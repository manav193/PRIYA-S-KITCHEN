import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getActiveCoupons, getMenuItems, getSettings } from "@/lib/data";
import { evaluateCoupon } from "@/lib/coupons";
import { calculateDistanceKm, evaluateDelivery } from "@/lib/deliveryMath";
import { generateClientOrderNumber } from "@/lib/posMath";
import { createServiceClient } from "@/lib/supabase/server";
import {
  isPlaceholderEnv,
  isSupabaseConfigured,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from "@/lib/supabase/config";
import type { Database, Order, OrderItem } from "@/types/database";

export const dynamic = "force-dynamic";

interface VerifyOrderSummaryInput {
  orderType?: "online_delivery" | "takeaway";
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  deliveryMapsUrl?: string | null;
  deliveryLandmark?: string | null;
  appliedCouponCode?: string | null;
  items?: Array<{
    item_id?: string;
    menuItemId?: string;
    variant_label?: string;
    variantLabel?: string;
    qty?: number;
    quantity?: number;
    notes?: string;
    instructions?: string;
  }>;
}

interface VerifyPaymentRequestBody {
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  orderSummary?: VerifyOrderSummaryInput;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function generateFourDigitSequence(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return 1000 + (buf[0] % 9000);
}

/**
 * Edge-compatible Razorpay signature verification using Web Crypto HMAC-SHA256.
 */
async function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string,
): Promise<boolean> {
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const macBuffer = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    encoder.encode(`${orderId}|${paymentId}`),
  );

  const expectedHex = Array.from(new Uint8Array(macBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  const providedHex = signature.trim().toLowerCase();
  if (expectedHex.length !== providedHex.length) return false;

  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ providedHex.charCodeAt(i);
  }
  return diff === 0;
}

export async function POST(request: Request) {
  let body: VerifyPaymentRequestBody;
  try {
    body = (await request.json()) as VerifyPaymentRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const razorpayOrderId = (body.razorpay_order_id ?? body.razorpayOrderId ?? "").trim();
  const rawPaymentId = (body.razorpay_payment_id ?? body.razorpayPaymentId ?? "").trim();
  const razorpaySignature = (body.razorpay_signature ?? body.razorpaySignature ?? "").trim();

  if (!razorpayOrderId) {
    return NextResponse.json({ error: "Missing razorpayOrderId." }, { status: 400 });
  }

  const rawKeyId = process.env.RAZORPAY_KEY_ID?.trim();
  const rawKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const keyId = !isPlaceholderEnv(rawKeyId) ? rawKeyId : undefined;
  const keySecret = !isPlaceholderEnv(rawKeySecret) ? rawKeySecret : undefined;
  const isLiveRazorpay = Boolean(keyId && keySecret);

  let razorpayPaymentId = rawPaymentId;

  // 1. Verify payment signature (Live Web Crypto HMAC-SHA256 vs Demo Mode)
  if (isLiveRazorpay && keySecret) {
    if (!razorpayPaymentId || !razorpaySignature) {
      return NextResponse.json(
        { error: "Missing Razorpay payment ID or signature." },
        { status: 400 },
      );
    }
    const validSignature = await verifyRazorpaySignature(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      keySecret,
    );
    if (!validSignature) {
      return NextResponse.json(
        { error: "Payment signature verification failed." },
        { status: 400 },
      );
    }
  } else {
    if (!razorpayOrderId.startsWith("order_demo_")) {
      return NextResponse.json(
        { error: "Invalid demo Razorpay order reference." },
        { status: 400 },
      );
    }
    if (!razorpayPaymentId) {
      razorpayPaymentId = `pay_demo_${Date.now()}`;
    }
  }

  // 2. Validate & recompute authoritative order snapshot
  const summary = body.orderSummary;
  if (!summary) {
    return NextResponse.json({ error: "Missing orderSummary." }, { status: 400 });
  }

  const orderType = summary.orderType;
  if (orderType !== "online_delivery" && orderType !== "takeaway") {
    return NextResponse.json({ error: "Invalid orderType." }, { status: 400 });
  }

  const customerName = (summary.customerName ?? "").trim();
  const customerPhone = (summary.customerPhone ?? "").trim();
  if (customerName.length < 2 || customerPhone.replace(/\D/g, "").length < 10) {
    return NextResponse.json(
      { error: "Valid customer name and 10-digit phone number are required." },
      { status: 400 },
    );
  }

  const rawItems = Array.isArray(summary.items) ? summary.items : [];
  if (rawItems.length === 0) {
    return NextResponse.json({ error: "Order contains no items." }, { status: 400 });
  }

  const [settings, menuItems, activeCoupons] = await Promise.all([
    getSettings({ fresh: true }),
    getMenuItems({ fresh: true }),
    getActiveCoupons({ fresh: true }),
  ]);

  const menuById = new Map(menuItems.map((m) => [m.id, m]));
  const nowIso = new Date().toISOString();
  const canonicalItems: OrderItem[] = [];

  for (const raw of rawItems) {
    const itemId = (raw.item_id ?? raw.menuItemId ?? "").trim();
    const dish = menuById.get(itemId);
    if (!dish) {
      return NextResponse.json({ error: "Menu item not found." }, { status: 400 });
    }

    const qty = Math.floor(Number(raw.qty ?? raw.quantity ?? 0));
    if (!Number.isFinite(qty) || qty < 1) {
      return NextResponse.json({ error: `Invalid quantity for "${dish.name}".` }, { status: 400 });
    }

    const requestedLabel = (raw.variant_label ?? raw.variantLabel ?? "Standard").trim();
    const variants =
      dish.variants && dish.variants.length > 0
        ? dish.variants
        : [{ label: "Standard", price: dish.price }];
    const matchedVariant =
      variants.find((v) => v.label.toLowerCase() === requestedLabel.toLowerCase()) ??
      (variants.length === 1 ? variants[0] : null);

    if (!matchedVariant) {
      return NextResponse.json(
        { error: `Invalid portion "${requestedLabel}" for "${dish.name}".` },
        { status: 400 },
      );
    }

    canonicalItems.push({
      line_id: crypto.randomUUID(),
      item_id: dish.id,
      name: dish.name,
      variant_label: matchedVariant.label,
      price: matchedVariant.price,
      qty,
      notes: (raw.notes ?? raw.instructions ?? "").trim().slice(0, 140),
      kot_batch: 1,
      added_at: nowIso,
      is_veg: dish.is_veg,
    });
  }

  const subtotal = round2(
    canonicalItems.reduce((sum, item) => sum + item.price * item.qty, 0),
  );

  let discount = 0;
  let appliedCouponId: string | null = null;
  let appliedCouponUsedCount = 0;
  const rawCouponCode = (summary.appliedCouponCode ?? "").trim();
  if (rawCouponCode) {
    const couponEval = evaluateCoupon(rawCouponCode, subtotal, activeCoupons);
    if (couponEval.valid) {
      discount = couponEval.discountAmount;
      appliedCouponId = couponEval.coupon.id;
      appliedCouponUsedCount = couponEval.coupon.used_count;
    }
  }

  let deliveryAddress: string | null = null;
  let deliveryLat: number | null = null;
  let deliveryLng: number | null = null;
  let deliveryMapsUrl: string | null = null;
  let deliveryLandmark: string | null = null;
  let distanceKm: number | null = null;
  let deliveryFee = 0;

  if (orderType === "online_delivery") {
    deliveryAddress = (summary.deliveryAddress ?? "").trim();
    const rawLat = summary.deliveryLat;
    const rawLng = summary.deliveryLng;
    deliveryLat =
      rawLat === null || rawLat === undefined || rawLat === ("" as unknown)
        ? Number.NaN
        : typeof rawLat === "number"
          ? rawLat
          : Number(rawLat);
    deliveryLng =
      rawLng === null || rawLng === undefined || rawLng === ("" as unknown)
        ? Number.NaN
        : typeof rawLng === "number"
          ? rawLng
          : Number(rawLng);

    if (
      deliveryAddress.length < 5 ||
      !Number.isFinite(deliveryLat) ||
      !Number.isFinite(deliveryLng) ||
      deliveryLat < -90 ||
      deliveryLat > 90 ||
      deliveryLng < -180 ||
      deliveryLng > 180 ||
      (deliveryLat === 0 && deliveryLng === 0)
    ) {
      return NextResponse.json(
        { error: "Valid delivery address and coordinates are required." },
        { status: 400 },
      );
    }

    // Authoritatively derive Google Maps pin URL from validated coordinates
    deliveryMapsUrl = `https://www.google.com/maps?q=${deliveryLat},${deliveryLng}`;
    deliveryLandmark = (summary.deliveryLandmark ?? "").trim().slice(0, 160) || null;

    distanceKm = calculateDistanceKm(settings.lat, settings.lng, deliveryLat, deliveryLng);
    const deliveryEval = evaluateDelivery(distanceKm, subtotal, settings);
    if (!deliveryEval.deliverable) {
      return NextResponse.json({ error: deliveryEval.reason }, { status: 400 });
    }
    deliveryFee = deliveryEval.deliveryFee;
  }

  const packagingFee = round2(Math.max(0, settings.packaging_fee));
  const taxableSubtotal = round2(Math.max(0, subtotal - discount));
  const gstRate = settings.gst_percent > 0 ? settings.gst_percent : 0;
  const halfGstRate = gstRate / 2;
  const cgst = round2((taxableSubtotal * halfGstRate) / 100);
  const sgst = round2((taxableSubtotal * halfGstRate) / 100);
  const grandTotal = round2(taxableSubtotal + cgst + sgst + deliveryFee + packagingFee);
  const expectedAmountPaise = Math.round(grandTotal * 100);

  // 2b. Verify live Razorpay order amount & currency match recomputed grandTotal
  if (isLiveRazorpay && keyId && keySecret) {
    const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
    const rpOrderRes = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpayOrderId)}`,
      {
        method: "GET",
        headers: { Authorization: authHeader },
      },
    );

    if (!rpOrderRes.ok) {
      return NextResponse.json(
        { error: "Unable to verify Razorpay order amount with payment gateway." },
        { status: 502 },
      );
    }

    const rpOrder = (await rpOrderRes.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
    };

    if (
      rpOrder.amount !== expectedAmountPaise ||
      (rpOrder.currency && rpOrder.currency.toUpperCase() !== "INR")
    ) {
      return NextResponse.json(
        { error: "Paid amount does not match computed order total." },
        { status: 400 },
      );
    }
  }

  const orderNumber = generateClientOrderNumber(generateFourDigitSequence());

  const fullOrder: Order = {
    id: crypto.randomUUID(),
    order_number: orderNumber,
    order_type: orderType,
    table_id: null,
    customer_name: customerName,
    customer_phone: customerPhone,
    delivery_address: deliveryAddress,
    delivery_lat: deliveryLat,
    delivery_lng: deliveryLng,
    delivery_maps_url: deliveryMapsUrl,
    delivery_landmark: deliveryLandmark,
    distance_km: distanceKm,
    items: canonicalItems,
    subtotal,
    cgst,
    sgst,
    delivery_fee: deliveryFee,
    packaging_fee: packagingFee,
    discount,
    grand_total: grandTotal,
    payment_status: "paid",
    payment_method: "razorpay",
    payment_breakdown: null,
    kot_count: 1,
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
    order_status: "preparing",
    rapido_tracking_url: null,
    rider_phone: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  // 3. Persist into Supabase `orders` if configured
  let persistedToSupabase = false;
  if (isSupabaseConfigured) {
    const supabase =
      createServiceClient() ??
      createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

    const baseInsertPayload = {
      id: fullOrder.id,
      order_number: fullOrder.order_number,
      order_type: fullOrder.order_type,
      table_id: null,
      customer_name: fullOrder.customer_name,
      customer_phone: fullOrder.customer_phone,
      delivery_address: fullOrder.delivery_address,
      delivery_lat: fullOrder.delivery_lat,
      delivery_lng: fullOrder.delivery_lng,
      distance_km: fullOrder.distance_km,
      items: fullOrder.items,
      subtotal: fullOrder.subtotal,
      cgst: fullOrder.cgst,
      sgst: fullOrder.sgst,
      delivery_fee: fullOrder.delivery_fee,
      packaging_fee: fullOrder.packaging_fee,
      discount: fullOrder.discount,
      grand_total: fullOrder.grand_total,
      payment_status: "paid" as const,
      payment_method: "razorpay" as const,
      payment_breakdown: null,
      kot_count: 1,
      razorpay_order_id: fullOrder.razorpay_order_id,
      razorpay_payment_id: fullOrder.razorpay_payment_id,
      order_status: "preparing" as const,
    };

    let { error: insertErr } = await supabase.from("orders").insert({
      ...baseInsertPayload,
      delivery_maps_url: fullOrder.delivery_maps_url,
      delivery_landmark: fullOrder.delivery_landmark,
    });

    // Schema-safe fallback if the live DB has not yet applied `phase5_location_dispatch.sql`
    if (
      insertErr &&
      (insertErr.code === "42703" ||
        insertErr.code === "PGRST204" ||
        /delivery_maps_url|delivery_landmark/i.test(insertErr.message))
    ) {
      const fallbackAddress =
        deliveryAddress && deliveryLandmark
          ? `${deliveryAddress} (Landmark: ${deliveryLandmark})`
          : deliveryAddress;
      const retry = await supabase.from("orders").insert({
        ...baseInsertPayload,
        delivery_address: fallbackAddress,
      });
      insertErr = retry.error;
    }

    if (insertErr) {
      // Handle idempotent retry if razorpay_order_id was already recorded
      if (insertErr.code === "23505") {
        const { data: existingOrder } = await supabase
          .from("orders")
          .select("*")
          .eq("razorpay_order_id", razorpayOrderId)
          .maybeSingle();

        if (existingOrder) {
          return NextResponse.json({
            verified: true,
            demoMode: !isLiveRazorpay,
            persistedToSupabase: true,
            order: existingOrder,
          });
        }
      }

      return NextResponse.json(
        {
          error: "Payment verified, but failed to record order in database.",
          details: insertErr.message,
        },
        { status: 500 },
      );
    }

    persistedToSupabase = true;

    if (appliedCouponId) {
      await supabase
        .from("coupons")
        .update({ used_count: appliedCouponUsedCount + 1 })
        .eq("id", appliedCouponId);
    }
  }

  return NextResponse.json({
    verified: true,
    demoMode: !isLiveRazorpay,
    persistedToSupabase,
    order: fullOrder,
  });
}
