import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isPlaceholderEnv, isSupabaseConfigured } from "@/lib/supabase/config";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        notes?: Record<string, string>;
      };
    };
    order?: {
      entity?: {
        id?: string;
        receipt?: string;
        notes?: Record<string, string>;
      };
    };
  };
}

function timingSafeHexEquals(expectedHex: string, providedHex: string): boolean {
  const a = Buffer.from(expectedHex.trim().toLowerCase(), "utf8");
  const b = Buffer.from(providedHex.trim().toLowerCase(), "utf8");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const rawSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  const webhookSecret = !isPlaceholderEnv(rawSecret) ? rawSecret : undefined;

  if (!webhookSecret) {
    return NextResponse.json(
      { error: "RAZORPAY_WEBHOOK_SECRET is not configured." },
      { status: 503 },
    );
  }

  const signature = request.headers.get("x-razorpay-signature")?.trim();
  if (!signature) {
    return NextResponse.json(
      { error: "Missing x-razorpay-signature header." },
      { status: 401 },
    );
  }

  const rawBody = await request.text();
  const expectedHex = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  if (!timingSafeHexEquals(expectedHex, signature)) {
    return NextResponse.json(
      { error: "Invalid Razorpay webhook signature." },
      { status: 401 },
    );
  }

  let parsed: RazorpayWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON webhook body." }, { status: 400 });
  }

  const event = parsed.event ?? "";
  if (event !== "payment.captured" && event !== "order.paid") {
    return NextResponse.json({ ok: true, ignored: true, event });
  }

  if (!isSupabaseConfigured) {
    return NextResponse.json({ ok: true, demoMode: true, event });
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY is required to process webhooks." },
      { status: 503 },
    );
  }

  const paymentEntity = parsed.payload?.payment?.entity;
  const orderEntity = parsed.payload?.order?.entity;

  const razorpayOrderId = (paymentEntity?.order_id ?? orderEntity?.id ?? "").trim();
  const razorpayPaymentId = (paymentEntity?.id ?? "").trim();
  const receiptRef = (orderEntity?.receipt ?? "").trim();

  let matchedOrder: {
    id: string;
    order_number: string;
    payment_status: "pending" | "paid";
    order_status: string;
    razorpay_order_id: string | null;
    razorpay_payment_id: string | null;
  } | null = null;

  if (razorpayOrderId) {
    const { data, error } = await serviceClient
      .from("orders")
      .select(
        "id, order_number, payment_status, order_status, razorpay_order_id, razorpay_payment_id",
      )
      .eq("razorpay_order_id", razorpayOrderId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    matchedOrder = data;
  }

  if (!matchedOrder && receiptRef && /^PK\d{6}-\d{4}$/i.test(receiptRef)) {
    const { data, error } = await serviceClient
      .from("orders")
      .select(
        "id, order_number, payment_status, order_status, razorpay_order_id, razorpay_payment_id",
      )
      .eq("order_number", receiptRef.toUpperCase())
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    matchedOrder = data;
  }

  if (!matchedOrder) {
    return NextResponse.json({
      ok: true,
      event,
      matched: false,
      note: "No matching order row found yet (verify-payment may handle creation).",
    });
  }

  const alreadyProcessed =
    matchedOrder.payment_status === "paid" &&
    Boolean(matchedOrder.razorpay_payment_id) &&
    matchedOrder.order_status !== "running";

  if (alreadyProcessed) {
    return NextResponse.json({
      ok: true,
      event,
      alreadyProcessed: true,
      orderNumber: matchedOrder.order_number,
    });
  }

  const nextStatus =
    matchedOrder.order_status === "running"
      ? "preparing"
      : matchedOrder.order_status;

  const { error: updateErr } = await serviceClient
    .from("orders")
    .update({
      payment_status: "paid",
      payment_method: "razorpay",
      razorpay_order_id: matchedOrder.razorpay_order_id ?? (razorpayOrderId || null),
      razorpay_payment_id:
        matchedOrder.razorpay_payment_id ?? (razorpayPaymentId || null),
      order_status: nextStatus as
        | "running"
        | "preparing"
        | "out_for_delivery"
        | "completed"
        | "cancelled",
      updated_at: new Date().toISOString(),
    })
    .eq("id", matchedOrder.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    event,
    updated: true,
    orderNumber: matchedOrder.order_number,
  });
}
