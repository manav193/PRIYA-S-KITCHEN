import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { mockOrders } from "@/lib/mockData";
import type { Database, Order, OrderItem } from "@/types/database";

function normalizeOrderItems(raw: unknown): OrderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === "object"))
    .map((v, idx) => ({
      line_id: typeof v.line_id === "string" && v.line_id ? v.line_id : `line-${idx + 1}`,
      item_id: typeof v.item_id === "string" ? v.item_id : "",
      name: typeof v.name === "string" ? v.name : "Item",
      variant_label:
        typeof v.variant_label === "string" && v.variant_label
          ? v.variant_label
          : "Standard",
      price: Number(v.price) || 0,
      qty: Math.max(1, Number(v.qty ?? 1)),
      notes: typeof v.notes === "string" ? v.notes : "",
      kot_batch: Math.max(1, Number(v.kot_batch ?? 1)),
      added_at: typeof v.added_at === "string" ? v.added_at : new Date().toISOString(),
      is_veg: typeof v.is_veg === "boolean" ? v.is_veg : undefined,
    }));
}

function normalizeOrders(rows: Database["public"]["Tables"]["orders"]["Row"][]): Order[] {
  return rows.map((o) => ({
    ...o,
    items: normalizeOrderItems(o.items),
    subtotal: Number(o.subtotal) || 0,
    cgst: Number(o.cgst) || 0,
    sgst: Number(o.sgst) || 0,
    delivery_fee: Number(o.delivery_fee) || 0,
    packaging_fee: Number(o.packaging_fee) || 0,
    discount: Number(o.discount) || 0,
    grand_total: Number(o.grand_total) || 0,
    kot_count: Math.max(1, Number(o.kot_count) || 1),
    payment_breakdown:
      o.payment_breakdown && typeof o.payment_breakdown === "object"
        ? o.payment_breakdown
        : null,
  }));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawQuery = (searchParams.get("q") ?? searchParams.get("order") ?? "").trim();

  if (!rawQuery) {
    return NextResponse.json(
      { error: "Provide an order number or phone number to track." },
      { status: 400 },
    );
  }

  const upperQuery = rawQuery.toUpperCase();
  const digitsOnly = rawQuery.replace(/\D/g, "");
  const lastTenDigits = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

  if (!isSupabaseConfigured) {
    const matches = mockOrders.filter((o) => {
      if (o.order_type === "dine_in") return false;
      if (o.order_number.toUpperCase() === upperQuery) return true;
      if (lastTenDigits.length >= 10) {
        return o.customer_phone.replace(/\D/g, "").endsWith(lastTenDigits);
      }
      return false;
    });
    return NextResponse.json({ demoMode: true, orders: matches });
  }

  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || SUPABASE_ANON_KEY;
  const supabase = createSupabaseClient<Database>(SUPABASE_URL, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Match by exact Order Number first
  if (upperQuery.startsWith("PK")) {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .ilike("order_number", upperQuery)
      .in("order_type", ["online_delivery", "takeaway"])
      .order("created_at", { ascending: false })
      .limit(5);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ demoMode: false, orders: normalizeOrders(data ?? []) });
  }

  // Otherwise lookup by phone number (last 10 digits)
  if (lastTenDigits.length < 10) {
    return NextResponse.json({ demoMode: false, orders: [] });
  }

  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .ilike("customer_phone", `%${lastTenDigits}%`)
    .in("order_type", ["online_delivery", "takeaway"])
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ demoMode: false, orders: normalizeOrders(data ?? []) });
}
