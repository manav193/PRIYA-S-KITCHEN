/**
 * Shared row-normalization helpers for both server (`data.ts`) and browser
 * (`AdminContext.tsx`) Supabase queries.
 */
import type {
  Coupon,
  MenuItem,
  MenuVariant,
  Order,
  OrderItem,
  PaymentBreakdown,
  RestaurantTable,
  Settings,
  TableZone,
} from "@/types/database";
import { MENU_CATEGORIES, TABLE_ZONES } from "@/types/database";
import { mockSettings } from "@/lib/mockData";

export function toNumber(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeVariants(raw: unknown, fallbackPrice: number): MenuVariant[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const parsed = raw
      .filter((entry): entry is Record<string, unknown> =>
        Boolean(entry && typeof entry === "object"),
      )
      .map((entry) => ({
        label:
          typeof entry.label === "string" && entry.label.trim()
            ? entry.label.trim()
            : "Standard",
        price: toNumber(entry.price, fallbackPrice),
      }))
      .filter((entry) => entry.price >= 0);
    if (parsed.length > 0) return parsed;
  }
  return [{ label: "Standard", price: fallbackPrice }];
}

export function normalizeSettingsRow(data: Record<string, unknown>): Settings {
  const s = data as Partial<Settings>;
  return {
    ...mockSettings,
    ...s,
    lat: toNumber(s.lat, mockSettings.lat),
    lng: toNumber(s.lng, mockSettings.lng),
    order_cutoff_mins: toNumber(s.order_cutoff_mins, mockSettings.order_cutoff_mins),
    free_delivery_above: toNumber(s.free_delivery_above, mockSettings.free_delivery_above),
    max_delivery_radius_km: toNumber(
      s.max_delivery_radius_km,
      mockSettings.max_delivery_radius_km,
    ),
    gst_percent: toNumber(s.gst_percent, mockSettings.gst_percent),
    packaging_fee: toNumber(s.packaging_fee, mockSettings.packaging_fee),
    lunch_open: s.lunch_open || mockSettings.lunch_open,
    lunch_close: s.lunch_close || mockSettings.lunch_close,
    dinner_open: s.dinner_open || mockSettings.dinner_open,
    dinner_close: s.dinner_close || mockSettings.dinner_close,
    instagram_url: s.instagram_url || mockSettings.instagram_url,
    google_maps_embed_url: s.google_maps_embed_url || mockSettings.google_maps_embed_url,
    delivery_slabs: Array.isArray(s.delivery_slabs)
      ? s.delivery_slabs
      : mockSettings.delivery_slabs,
  };
}

const categoryOrderMap = new Map<string, number>(MENU_CATEGORIES.map((c, i) => [c, i]));

export function normalizeMenuItemsRows(rows: MenuItem[]): MenuItem[] {
  return rows
    .map((item) => {
      const basePrice = toNumber(item.price);
      const variants = normalizeVariants(item.variants, basePrice);
      return {
        ...item,
        price: variants[0]?.price ?? basePrice,
        variants,
      };
    })
    .sort((a, b) => (categoryOrderMap.get(a.category) ?? 99) - (categoryOrderMap.get(b.category) ?? 99));
}

export function normalizeCouponRow(c: Coupon): Coupon {
  return {
    ...c,
    discount_value: toNumber(c.discount_value),
    max_discount: c.max_discount !== null ? toNumber(c.max_discount) : null,
    min_order_amount: toNumber(c.min_order_amount),
    used_count: toNumber(c.used_count),
  };
}

export function normalizeTableZone(raw: unknown): TableZone {
  if (typeof raw === "string" && (TABLE_ZONES as readonly string[]).includes(raw)) {
    return raw as TableZone;
  }
  return "Main Dining";
}

export function normalizeTableRow(t: RestaurantTable): RestaurantTable {
  return {
    ...t,
    capacity: toNumber(t.capacity, 4),
    zone: normalizeTableZone(t.zone),
    occupied_since: t.occupied_since ?? null,
  };
}

export function normalizeOrderItems(raw: unknown): OrderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === "object"))
    .map((v, idx) => ({
      line_id: typeof v.line_id === "string" && v.line_id ? v.line_id : `line-${idx + 1}`,
      item_id:
        typeof v.item_id === "string"
          ? v.item_id
          : typeof v.menu_item_id === "string"
            ? v.menu_item_id
            : "",
      name: typeof v.name === "string" ? v.name : "Item",
      variant_label:
        typeof v.variant_label === "string" && v.variant_label
          ? v.variant_label
          : "Standard",
      price: toNumber(v.price, 0),
      qty: Math.max(1, toNumber(v.qty ?? v.quantity, 1)),
      notes:
        typeof v.notes === "string"
          ? v.notes
          : typeof v.instructions === "string"
            ? v.instructions
            : "",
      kot_batch: Math.max(1, toNumber(v.kot_batch, 1)),
      added_at:
        typeof v.added_at === "string" && v.added_at
          ? v.added_at
          : new Date().toISOString(),
      is_veg: typeof v.is_veg === "boolean" ? v.is_veg : undefined,
    }));
}

export function normalizeOrderRow(raw: Record<string, unknown>): Order {
  const o = raw as Partial<Order>;
  return {
    id: String(raw.id),
    order_number: String(raw.order_number ?? ""),
    order_type: (o.order_type as Order["order_type"]) ?? "online_delivery",
    table_id: typeof raw.table_id === "string" ? raw.table_id : null,
    customer_name: typeof raw.customer_name === "string" ? raw.customer_name : "",
    customer_phone: typeof raw.customer_phone === "string" ? raw.customer_phone : "",
    delivery_address:
      typeof raw.delivery_address === "string" ? raw.delivery_address : null,
    delivery_lat: typeof raw.delivery_lat === "number" ? raw.delivery_lat : null,
    delivery_lng: typeof raw.delivery_lng === "number" ? raw.delivery_lng : null,
    delivery_maps_url:
      typeof raw.delivery_maps_url === "string" ? raw.delivery_maps_url : null,
    delivery_landmark:
      typeof raw.delivery_landmark === "string" ? raw.delivery_landmark : null,
    distance_km: typeof raw.distance_km === "number" ? raw.distance_km : null,
    items: normalizeOrderItems(raw.items),
    subtotal: toNumber(raw.subtotal),
    cgst: toNumber(raw.cgst),
    sgst: toNumber(raw.sgst),
    delivery_fee: toNumber(raw.delivery_fee),
    packaging_fee: toNumber(raw.packaging_fee),
    discount: toNumber(raw.discount),
    grand_total: toNumber(raw.grand_total),
    payment_status: (o.payment_status as Order["payment_status"]) ?? "pending",
    payment_method: (o.payment_method as Order["payment_method"]) ?? "cash",
    payment_breakdown:
      raw.payment_breakdown && typeof raw.payment_breakdown === "object"
        ? (raw.payment_breakdown as PaymentBreakdown)
        : null,
    kot_count: Math.max(1, toNumber(raw.kot_count, 1)),
    razorpay_order_id:
      typeof raw.razorpay_order_id === "string" ? raw.razorpay_order_id : null,
    razorpay_payment_id:
      typeof raw.razorpay_payment_id === "string" ? raw.razorpay_payment_id : null,
    order_status: (o.order_status as Order["order_status"]) ?? "preparing",
    rapido_tracking_url:
      typeof raw.rapido_tracking_url === "string" ? raw.rapido_tracking_url : null,
    rider_phone: typeof raw.rider_phone === "string" ? raw.rider_phone : null,
    created_at:
      typeof raw.created_at === "string" ? raw.created_at : new Date().toISOString(),
    updated_at:
      typeof raw.updated_at === "string" ? raw.updated_at : new Date().toISOString(),
  };
}
