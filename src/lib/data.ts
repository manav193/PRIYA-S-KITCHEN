/**
 * Server-side data access with graceful fallback.
 *
 * Queries Supabase when configured and falls back cleanly to `mockData.ts`
 * so both the public storefront and `/admin` work out of the box.
 */
import type {
  Coupon,
  GalleryImage,
  MenuItem,
  MenuVariant,
  Order,
  OrderItem,
  Reservation,
  RestaurantTable,
  Review,
  Settings,
  TableZone,
} from "@/types/database";
import { MENU_CATEGORIES, TABLE_ZONES } from "@/types/database";
import { createClient, createPublicClient } from "@/lib/supabase/server";
import {
  mockCoupons,
  mockGallery,
  mockMenuItems,
  mockOrders,
  mockReservations,
  mockReviews,
  mockSettings,
  mockTables,
} from "@/lib/mockData";

function warn(scope: string, message: string) {
  if (process.env.NODE_ENV !== "test") {
    console.warn(`[data:${scope}] falling back to mock data — ${message}`);
  }
}

function toNumber(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeVariants(raw: unknown, fallbackPrice: number): MenuVariant[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const parsed = raw
      .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
      .map((entry) => ({
        label: typeof entry.label === "string" && entry.label.trim() ? entry.label.trim() : "Standard",
        price: toNumber(entry.price, fallbackPrice),
      }))
      .filter((entry) => entry.price >= 0);
    if (parsed.length > 0) return parsed;
  }
  return [{ label: "Standard", price: fallbackPrice }];
}

export async function getSettings(): Promise<Settings> {
  const supabase = createPublicClient();
  if (!supabase) return mockSettings;

  const { data, error } = await supabase.from("settings").select("*").limit(1).maybeSingle();
  if (error || !data) {
    warn("settings", error?.message ?? "no settings row");
    return mockSettings;
  }
  return {
    ...mockSettings,
    ...data,
    lat: toNumber(data.lat, mockSettings.lat),
    lng: toNumber(data.lng, mockSettings.lng),
    order_cutoff_mins: toNumber(data.order_cutoff_mins, mockSettings.order_cutoff_mins),
    free_delivery_above: toNumber(data.free_delivery_above, mockSettings.free_delivery_above),
    max_delivery_radius_km: toNumber(data.max_delivery_radius_km, mockSettings.max_delivery_radius_km),
    gst_percent: toNumber(data.gst_percent, mockSettings.gst_percent),
    packaging_fee: toNumber(data.packaging_fee, mockSettings.packaging_fee),
    lunch_open: data.lunch_open || mockSettings.lunch_open,
    lunch_close: data.lunch_close || mockSettings.lunch_close,
    dinner_open: data.dinner_open || mockSettings.dinner_open,
    dinner_close: data.dinner_close || mockSettings.dinner_close,
    instagram_url: data.instagram_url || mockSettings.instagram_url,
    google_maps_embed_url: data.google_maps_embed_url || mockSettings.google_maps_embed_url,
    delivery_slabs: Array.isArray(data.delivery_slabs) ? data.delivery_slabs : mockSettings.delivery_slabs,
  };
}

export async function getMenuItems(): Promise<MenuItem[]> {
  const supabase = createPublicClient();
  if (!supabase) return mockMenuItems;

  const { data, error } = await supabase
    .from("menu_items")
    .select("*")
    .order("created_at", { ascending: true })
    .order("name", { ascending: true });

  if (error || !data || data.length === 0) {
    warn("menu_items", error?.message ?? "table is empty");
    return mockMenuItems;
  }

  const order = new Map<string, number>(MENU_CATEGORIES.map((c, i) => [c, i]));
  return data
    .map((item) => {
      const basePrice = toNumber(item.price);
      const variants = normalizeVariants(item.variants, basePrice);
      return {
        ...item,
        price: variants[0]?.price ?? basePrice,
        variants,
      };
    })
    .sort((a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99));
}

export async function getBestsellers(limit = 6): Promise<MenuItem[]> {
  const items = await getMenuItems();
  return items.filter((i) => i.is_bestseller && i.is_available).slice(0, limit);
}

export async function getActiveCoupons(): Promise<Coupon[]> {
  const supabase = createPublicClient();
  if (!supabase) return mockCoupons.filter((c) => c.is_active);

  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .eq("is_active", true)
    .order("min_order_amount", { ascending: true });

  if (error || !data) {
    warn("coupons", error?.message ?? "no data");
    return mockCoupons.filter((c) => c.is_active);
  }

  return data.map((c) => ({
    ...c,
    discount_value: toNumber(c.discount_value),
    max_discount: c.max_discount !== null ? toNumber(c.max_discount) : null,
    min_order_amount: toNumber(c.min_order_amount),
    used_count: toNumber(c.used_count),
  }));
}

export async function getGallery(): Promise<GalleryImage[]> {
  const supabase = createPublicClient();
  if (!supabase) return mockGallery;

  const { data, error } = await supabase
    .from("gallery")
    .select("*")
    .order("created_at", { ascending: true });

  if (error || !data || data.length === 0) {
    warn("gallery", error?.message ?? "table is empty");
    return mockGallery;
  }
  return data;
}

export async function getApprovedReviews(): Promise<Review[]> {
  const supabase = createPublicClient();
  const approvedMocks = mockReviews.filter((r) => r.is_approved);
  if (!supabase) return approvedMocks;

  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("is_approved", true)
    .order("created_at", { ascending: false });

  if (error || !data) {
    warn("reviews", error?.message ?? "no data");
    return approvedMocks;
  }
  return data;
}

/* ------------------------------------------------------------------ */
/* Admin-scoped reads (authenticated session client + mock fallback)  */
/* ------------------------------------------------------------------ */

function normalizeTableZone(raw: unknown): TableZone {
  if (typeof raw === "string" && (TABLE_ZONES as readonly string[]).includes(raw)) {
    return raw as TableZone;
  }
  return "Main Dining";
}

function normalizeOrderItems(raw: unknown): OrderItem[] {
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

export async function getAdminSnapshot(): Promise<{
  settings: Settings;
  menuItems: MenuItem[];
  coupons: Coupon[];
  tables: RestaurantTable[];
  orders: Order[];
  reservations: Reservation[];
  gallery: GalleryImage[];
  reviews: Review[];
}> {
  const supabase = await createClient();
  if (!supabase) {
    return {
      settings: mockSettings,
      menuItems: mockMenuItems,
      coupons: mockCoupons,
      tables: mockTables,
      orders: mockOrders,
      reservations: mockReservations,
      gallery: mockGallery,
      reviews: mockReviews,
    };
  }

  const [
    settings,
    menuItems,
    couponsRes,
    tablesRes,
    ordersRes,
    reservationsRes,
    gallery,
    reviewsRes,
  ] = await Promise.all([
    getSettings(),
    getMenuItems(),
    supabase.from("coupons").select("*").order("created_at", { ascending: false }),
    supabase.from("restaurant_tables").select("*").order("created_at", { ascending: true }),
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(150),
    supabase
      .from("reservations")
      .select("*")
      .order("reservation_date", { ascending: true })
      .order("created_at", { ascending: false }),
    getGallery(),
    supabase.from("reviews").select("*").order("created_at", { ascending: false }),
  ]);

  const coupons: Coupon[] =
    !couponsRes.error && couponsRes.data
      ? couponsRes.data.map((c) => ({
          ...c,
          discount_value: toNumber(c.discount_value),
          max_discount: c.max_discount !== null ? toNumber(c.max_discount) : null,
          min_order_amount: toNumber(c.min_order_amount),
          used_count: toNumber(c.used_count),
        }))
      : mockCoupons;

  const tables: RestaurantTable[] =
    !tablesRes.error && tablesRes.data && tablesRes.data.length > 0
      ? tablesRes.data.map((t) => ({
          ...t,
          capacity: toNumber(t.capacity, 4),
          zone: normalizeTableZone(t.zone),
          occupied_since: t.occupied_since ?? null,
        }))
      : mockTables;

  const orders: Order[] =
    !ordersRes.error && ordersRes.data
      ? ordersRes.data.map((o) => ({
          ...o,
          items: normalizeOrderItems(o.items),
          subtotal: toNumber(o.subtotal),
          cgst: toNumber(o.cgst),
          sgst: toNumber(o.sgst),
          delivery_fee: toNumber(o.delivery_fee),
          packaging_fee: toNumber(o.packaging_fee),
          discount: toNumber(o.discount),
          grand_total: toNumber(o.grand_total),
          kot_count: Math.max(1, toNumber(o.kot_count, 1)),
          payment_breakdown:
            o.payment_breakdown && typeof o.payment_breakdown === "object"
              ? o.payment_breakdown
              : null,
        }))
      : mockOrders;

  const reservations: Reservation[] =
    !reservationsRes.error && reservationsRes.data ? reservationsRes.data : mockReservations;

  const reviews: Review[] =
    !reviewsRes.error && reviewsRes.data ? reviewsRes.data : mockReviews;

  return {
    settings,
    menuItems,
    coupons,
    tables,
    orders,
    reservations,
    gallery,
    reviews,
  };
}
