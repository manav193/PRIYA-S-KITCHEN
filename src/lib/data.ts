/**
 * Server-side data access with graceful fallback.
 *
 * Queries Supabase when configured and falls back cleanly to `mockData.ts`
 * so both the public storefront and `/admin` work out of the box.
 */
import { unstable_noStore as noStore } from "next/cache";
import type {
  Coupon,
  GalleryImage,
  MenuItem,
  Order,
  Reservation,
  RestaurantTable,
  Review,
  Settings,
} from "@/types/database";
import { createClient, createPublicClient } from "@/lib/supabase/server";
import {
  normalizeCouponRow,
  normalizeMenuItemsRows,
  normalizeOrderRow,
  normalizeSettingsRow,
  normalizeTableRow,
  toNumber,
} from "@/lib/normalizers";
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

export async function getSettings(options?: { fresh?: boolean }): Promise<Settings> {
  if (options?.fresh) noStore();
  const supabase = createPublicClient();
  if (!supabase) return mockSettings;

  const { data, error } = await supabase.from("settings").select("*").limit(1).maybeSingle();
  if (error || !data) {
    warn("settings", error?.message ?? "no settings row");
    return mockSettings;
  }
  return normalizeSettingsRow(data as unknown as Record<string, unknown>);
}

export async function getMenuItems(options?: { fresh?: boolean }): Promise<MenuItem[]> {
  if (options?.fresh) noStore();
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

  return normalizeMenuItemsRows(data);
}

export async function getBestsellers(limit = 6): Promise<MenuItem[]> {
  const items = await getMenuItems();
  return items.filter((i) => i.is_bestseller && i.is_available).slice(0, limit);
}

export async function getActiveCoupons(options?: { fresh?: boolean }): Promise<Coupon[]> {
  if (options?.fresh) noStore();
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
  noStore();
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
    settingsRes,
    menuRes,
    couponsRes,
    tablesRes,
    ordersRes,
    reservationsRes,
    galleryRes,
    reviewsRes,
  ] = await Promise.all([
    supabase.from("settings").select("*").limit(1).maybeSingle(),
    supabase
      .from("menu_items")
      .select("*")
      .order("created_at", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("coupons").select("*").order("created_at", { ascending: false }),
    supabase.from("restaurant_tables").select("*").order("created_at", { ascending: true }),
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(200),
    supabase
      .from("reservations")
      .select("*")
      .order("reservation_date", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase.from("gallery").select("*").order("created_at", { ascending: true }),
    supabase.from("reviews").select("*").order("created_at", { ascending: false }),
  ]);

  const settings: Settings =
    !settingsRes.error && settingsRes.data
      ? normalizeSettingsRow(settingsRes.data as unknown as Record<string, unknown>)
      : mockSettings;

  const menuItems: MenuItem[] =
    !menuRes.error && menuRes.data && menuRes.data.length > 0
      ? normalizeMenuItemsRows(menuRes.data)
      : mockMenuItems;

  const coupons: Coupon[] =
    !couponsRes.error && couponsRes.data
      ? couponsRes.data.map(normalizeCouponRow)
      : mockCoupons;

  const tables: RestaurantTable[] =
    !tablesRes.error && tablesRes.data && tablesRes.data.length > 0
      ? tablesRes.data.map(normalizeTableRow)
      : mockTables;

  const orders: Order[] =
    !ordersRes.error && ordersRes.data
      ? ordersRes.data.map((o) => normalizeOrderRow(o as unknown as Record<string, unknown>))
      : mockOrders;

  const reservations: Reservation[] =
    !reservationsRes.error && reservationsRes.data ? reservationsRes.data : mockReservations;

  const gallery: GalleryImage[] =
    !galleryRes.error && galleryRes.data && galleryRes.data.length > 0
      ? galleryRes.data
      : mockGallery;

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
