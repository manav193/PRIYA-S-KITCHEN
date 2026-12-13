/**
 * Domain + database types for Priya's Kitchen (Phases 1, 2 & 3).
 *
 * Mirrors `supabase/schema.sql`, `supabase/phase2_updates.sql`, and
 * `supabase/phase3_updates.sql` 1:1.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/* ------------------------------------------------------------------ */
/* Enumerations                                                        */
/* ------------------------------------------------------------------ */

export const MENU_CATEGORIES = [
  "Starters",
  "Special Starters",
  "Biryanis",
  "Pulaos",
  "Veg Curries",
  "Non-Veg Curries",
  "Fried Rice",
  "Noodles",
  "Rice Items",
  "Rotis",
] as const;
export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export const PORTION_LABELS = ["Single", "Full", "Family", "Standard"] as const;
export type PortionLabel = (typeof PORTION_LABELS)[number];

export const TABLE_ZONES = ["Main Dining", "AC Family Lounge", "Express Counter"] as const;
export type TableZone = (typeof TABLE_ZONES)[number];

export type SpiceLevel = "mild" | "medium" | "spicy";
export type TableStatus = "available" | "occupied" | "billed";
export type OrderType = "dine_in" | "online_delivery" | "takeaway";
export type PaymentStatus = "pending" | "paid";
export type PaymentMethod = "cash" | "upi" | "card" | "split" | "razorpay";
export type OrderStatus =
  | "running"
  | "preparing"
  | "out_for_delivery"
  | "completed"
  | "cancelled";
export type ReservationStatus = "pending" | "confirmed" | "cancelled";
export type GalleryCategory = "ambiance" | "food" | "events";
export type DiscountType = "percentage" | "flat";

export const SEATING_ZONES = ["Main Dining", "Rooftop", "Private Lounge"] as const;
export type SeatingZone = (typeof SEATING_ZONES)[number];

/* ------------------------------------------------------------------ */
/* Row interfaces                                                      */
/* ------------------------------------------------------------------ */

export interface DeliverySlab {
  min_km: number;
  max_km: number;
  fee: number;
  min_order: number;
}

export interface MenuVariant {
  label: string;
  price: number;
}

export interface Settings {
  id: number;
  restaurant_name: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  lat: number;
  lng: number;
  opening_time: string;
  closing_time: string;
  lunch_open: string;
  lunch_close: string;
  dinner_open: string;
  dinner_close: string;
  order_cutoff_mins: number;
  is_online_open: boolean;
  free_delivery_above: number;
  max_delivery_radius_km: number;
  delivery_slabs: DeliverySlab[];
  gst_percent: number;
  packaging_fee: number;
  gstin: string;
  fssai_no: string;
  instagram_url: string;
  google_review_url: string;
  google_maps_embed_url: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  variants: MenuVariant[];
  category: MenuCategory;
  is_veg: boolean;
  is_bestseller: boolean;
  spice_level: SpiceLevel;
  image_url: string;
  is_available: boolean;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discount_type: DiscountType;
  discount_value: number;
  max_discount: number | null;
  min_order_amount: number;
  valid_until: string | null;
  usage_limit: number | null;
  used_count: number;
  show_in_cart: boolean;
  is_active: boolean;
  created_at: string;
}

export interface RestaurantTable {
  id: string;
  table_name: string;
  capacity: number;
  zone: TableZone;
  status: TableStatus;
  current_order_id: string | null;
  occupied_since: string | null;
  created_at: string;
}

/**
 * Multi-batch KOT & Order line snapshot stored inside `orders.items` (JSONB).
 */
export interface OrderItem {
  line_id: string;
  item_id: string;
  name: string;
  variant_label: string;
  price: number;
  qty: number;
  notes: string;
  kot_batch: number;
  added_at: string;
  is_veg?: boolean;
}

export interface PaymentBreakdown {
  cash?: number;
  upi?: number;
  card?: number;
}

export interface Order {
  id: string;
  order_number: string;
  order_type: OrderType;
  table_id: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_address: string | null;
  delivery_lat: number | null;
  delivery_lng: number | null;
  delivery_maps_url?: string | null;
  delivery_landmark?: string | null;
  distance_km: number | null;
  items: OrderItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  delivery_fee: number;
  packaging_fee: number;
  discount: number;
  grand_total: number;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  payment_breakdown: PaymentBreakdown | null;
  kot_count: number;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  order_status: OrderStatus;
  rapido_tracking_url: string | null;
  rider_phone: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Sanitized public order projection returned by `GET /api/orders/track?order=...`.
 * Excludes customer phone, exact GPS coordinates, and Razorpay internal IDs.
 */
export interface SafeTrackedOrder {
  id: string;
  order_number: string;
  order_type: OrderType;
  customer_name: string;
  delivery_address: string | null;
  delivery_landmark: string | null;
  distance_km: number | null;
  items: OrderItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  delivery_fee: number;
  packaging_fee: number;
  discount: number;
  grand_total: number;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  rapido_tracking_url: string | null;
  rider_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Reservation {
  id: string;
  customer_name: string;
  phone: string;
  email: string | null;
  reservation_date: string;
  time_slot: string;
  guests: number;
  seating_zone: SeatingZone;
  special_requests: string | null;
  status: ReservationStatus;
  created_at: string;
}

export interface GalleryImage {
  id: string;
  image_url: string;
  category: GalleryCategory;
  caption: string;
  created_at: string;
}

export interface Review {
  id: string;
  customer_name: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  created_at: string;
}

/* ------------------------------------------------------------------ */
/* Insert shapes                                                       */
/* ------------------------------------------------------------------ */

type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type SettingsInsert = Optional<
  Settings,
  | "id"
  | "opening_time"
  | "closing_time"
  | "lunch_open"
  | "lunch_close"
  | "dinner_open"
  | "dinner_close"
  | "order_cutoff_mins"
  | "is_online_open"
  | "free_delivery_above"
  | "max_delivery_radius_km"
  | "delivery_slabs"
  | "gst_percent"
  | "packaging_fee"
  | "instagram_url"
  | "google_maps_embed_url"
>;

export type MenuItemInsert = Optional<
  MenuItem,
  "id" | "created_at" | "is_available" | "is_bestseller" | "variants"
>;

export type CouponInsert = Optional<
  Coupon,
  | "id"
  | "created_at"
  | "description"
  | "max_discount"
  | "min_order_amount"
  | "valid_until"
  | "usage_limit"
  | "used_count"
  | "show_in_cart"
  | "is_active"
>;

export type RestaurantTableInsert = Optional<
  RestaurantTable,
  "id" | "created_at" | "status" | "current_order_id" | "occupied_since"
>;

export type OrderInsert = Optional<
  Order,
  | "id"
  | "order_number"
  | "created_at"
  | "updated_at"
  | "delivery_fee"
  | "packaging_fee"
  | "discount"
  | "table_id"
  | "delivery_address"
  | "delivery_lat"
  | "delivery_lng"
  | "delivery_maps_url"
  | "delivery_landmark"
  | "distance_km"
  | "payment_breakdown"
  | "kot_count"
  | "razorpay_order_id"
  | "razorpay_payment_id"
  | "rapido_tracking_url"
  | "rider_phone"
>;

export type ReservationInsert = Optional<
  Reservation,
  "id" | "created_at" | "status" | "email" | "special_requests"
>;

export type GalleryImageInsert = Optional<GalleryImage, "id" | "created_at">;
export type ReviewInsert = Optional<Review, "id" | "created_at" | "is_approved">;

/* ------------------------------------------------------------------ */
/* Supabase Database generic                                           */
/* ------------------------------------------------------------------ */

type Row<T> = { [K in keyof T]: T[K] };

type TableDef<R, I> = {
  Row: Row<R>;
  Insert: Row<I>;
  Update: Partial<Row<I>>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      settings: TableDef<Settings, SettingsInsert>;
      menu_items: TableDef<MenuItem, MenuItemInsert>;
      coupons: TableDef<Coupon, CouponInsert>;
      restaurant_tables: TableDef<RestaurantTable, RestaurantTableInsert>;
      orders: TableDef<Order, OrderInsert>;
      reservations: TableDef<Reservation, ReservationInsert>;
      gallery: TableDef<GalleryImage, GalleryImageInsert>;
      reviews: TableDef<Review, ReviewInsert>;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
