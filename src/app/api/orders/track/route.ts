import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServiceClient } from "@/lib/supabase/server";
import { normalizeOrderItems, toNumber } from "@/lib/normalizers";
import { mockOrders } from "@/lib/mockData";
import type { Order, SafeTrackedOrder } from "@/types/database";

export const dynamic = "force-dynamic";

const SAFE_TRACK_COLUMNS =
  "id, order_number, order_type, customer_name, delivery_address, delivery_landmark, distance_km, items, subtotal, cgst, sgst, delivery_fee, packaging_fee, discount, grand_total, payment_status, order_status, rapido_tracking_url, rider_phone, created_at, updated_at";

const SAFE_TRACK_COLUMNS_LEGACY =
  "id, order_number, order_type, customer_name, delivery_address, distance_km, items, subtotal, cgst, sgst, delivery_fee, packaging_fee, discount, grand_total, payment_status, order_status, rapido_tracking_url, rider_phone, created_at, updated_at";

function toSafeTrackedOrder(raw: Record<string, unknown> | Order): SafeTrackedOrder {
  const o = raw as Record<string, unknown>;
  return {
    id: String(o.id),
    order_number: String(o.order_number ?? ""),
    order_type: (o.order_type as SafeTrackedOrder["order_type"]) ?? "online_delivery",
    customer_name: typeof o.customer_name === "string" ? o.customer_name : "",
    delivery_address:
      typeof o.delivery_address === "string" ? o.delivery_address : null,
    delivery_landmark:
      typeof o.delivery_landmark === "string" ? o.delivery_landmark : null,
    distance_km: typeof o.distance_km === "number" ? o.distance_km : null,
    items: normalizeOrderItems(o.items),
    subtotal: toNumber(o.subtotal),
    cgst: toNumber(o.cgst),
    sgst: toNumber(o.sgst),
    delivery_fee: toNumber(o.delivery_fee),
    packaging_fee: toNumber(o.packaging_fee),
    discount: toNumber(o.discount),
    grand_total: toNumber(o.grand_total),
    payment_status:
      (o.payment_status as SafeTrackedOrder["payment_status"]) ?? "pending",
    order_status:
      (o.order_status as SafeTrackedOrder["order_status"]) ?? "preparing",
    rapido_tracking_url:
      typeof o.rapido_tracking_url === "string" ? o.rapido_tracking_url : null,
    rider_phone: typeof o.rider_phone === "string" ? o.rider_phone : null,
    created_at:
      typeof o.created_at === "string" ? o.created_at : new Date().toISOString(),
    updated_at:
      typeof o.updated_at === "string" ? o.updated_at : new Date().toISOString(),
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawOrder = (searchParams.get("order") ?? searchParams.get("q") ?? "").trim();

  if (!rawOrder) {
    return NextResponse.json(
      { error: "Provide your PK order number (e.g. PK261213-1004) to track." },
      { status: 400 },
    );
  }

  const orderNumber = rawOrder.toUpperCase();
  if (!/^PK\d{6}-\d{4}$/.test(orderNumber)) {
    return NextResponse.json(
      { error: "Invalid order number format. Expected PKYYMMDD-XXXX (e.g. PK261213-1004)." },
      { status: 400 },
    );
  }

  // Only expose demo lookup when Supabase is unconfigured
  if (!isSupabaseConfigured) {
    const match = mockOrders.find(
      (o) =>
        o.order_type !== "dine_in" &&
        o.order_number.toUpperCase() === orderNumber,
    );
    const safe = match ? toSafeTrackedOrder(match) : null;
    return NextResponse.json({
      demoMode: true,
      order: safe,
      orders: safe ? [safe] : [],
    });
  }

  const serviceClient = createServiceClient();
  if (!serviceClient) {
    return NextResponse.json(
      { error: "Order tracking requires SUPABASE_SERVICE_ROLE_KEY on the server." },
      { status: 503 },
    );
  }

  let { data, error } = await serviceClient
    .from("orders")
    .select(SAFE_TRACK_COLUMNS)
    .eq("order_number", orderNumber)
    .in("order_type", ["online_delivery", "takeaway"])
    .limit(1)
    .maybeSingle();

  // Schema-safe fallback if `delivery_landmark` column has not been added yet
  if (
    error &&
    (error.code === "42703" ||
      error.code === "PGRST204" ||
      /delivery_landmark/i.test(error.message))
  ) {
    const retry = await serviceClient
      .from("orders")
      .select(SAFE_TRACK_COLUMNS_LEGACY)
      .eq("order_number", orderNumber)
      .in("order_type", ["online_delivery", "takeaway"])
      .limit(1)
      .maybeSingle();
    data = retry.data as typeof data;
    error = retry.error;
  }

  if (error) {
    return NextResponse.json({ error: "Unable to look up order right now." }, { status: 500 });
  }

  const safe = data
    ? toSafeTrackedOrder(data as unknown as Record<string, unknown>)
    : null;

  return NextResponse.json({
    demoMode: false,
    order: safe,
    orders: safe ? [safe] : [],
  });
}
