"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type {
  Coupon,
  GalleryCategory,
  MenuItem,
  Order,
  OrderStatus,
  PaymentBreakdown,
  PaymentMethod,
  ReservationStatus,
  RestaurantTable,
  Settings,
} from "@/types/database";

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/menu");
  revalidatePath("/book-table");
  revalidatePath("/gallery");
  revalidatePath("/reviews");
  revalidatePath("/admin", "layout");
}

async function requireAuthenticatedClient() {
  const supabase = await createClient();
  if (!supabase) return { supabase: null, error: null };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { supabase: null, error: "Unauthorized: active staff session required." };
  }
  return { supabase, error: null };
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export async function saveSettingsAction(
  next: Settings,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const payload = {
    ...next,
    id: 1,
    opening_time: next.lunch_open,
    closing_time: next.dinner_close,
  };

  const { error } = await supabase.from("settings").upsert(payload, { onConflict: "id" });
  if (error) return { ok: false, error: error.message };

  revalidateAll();
  return { ok: true };
}

export async function toggleOnlineOpenAction(
  isOnlineOpen: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase
    .from("settings")
    .update({ is_online_open: isOnlineOpen })
    .eq("id", 1);
  if (error) return { ok: false, error: error.message };

  revalidateAll();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Coupons                                                             */
/* ------------------------------------------------------------------ */

export async function upsertCouponAction(
  coupon: Coupon,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("coupons").upsert(
    {
      id: coupon.id,
      code: coupon.code.trim().toUpperCase(),
      description: coupon.description.trim(),
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value,
      max_discount: coupon.max_discount,
      min_order_amount: coupon.min_order_amount,
      valid_until: coupon.valid_until,
      usage_limit: coupon.usage_limit,
      used_count: coupon.used_count,
      show_in_cart: coupon.show_in_cart,
      is_active: coupon.is_active,
    },
    { onConflict: "id" },
  );

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function deleteCouponAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Menu Items & Portion Variants                                       */
/* ------------------------------------------------------------------ */

export async function upsertMenuItemAction(
  item: MenuItem,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const basePrice = item.variants[0]?.price ?? item.price;

  const { error } = await supabase.from("menu_items").upsert(
    {
      id: item.id,
      name: item.name.trim(),
      description: item.description.trim(),
      price: basePrice,
      variants: item.variants,
      category: item.category,
      is_veg: item.is_veg,
      is_bestseller: item.is_bestseller,
      spice_level: item.spice_level,
      image_url: item.image_url.trim(),
      is_available: item.is_available,
    },
    { onConflict: "id" },
  );

  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function deleteMenuItemAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("menu_items").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Operations: Reservations, Gallery & Guest Reviews                   */
/* ------------------------------------------------------------------ */

export async function updateReservationStatusAction(
  id: string,
  status: ReservationStatus,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("reservations").update({ status }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function insertGalleryImageAction(img: {
  id: string;
  image_url: string;
  category: GalleryCategory;
  caption: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("gallery").insert(img);
  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function deleteGalleryImageAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("gallery").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function updateReviewApprovalAction(
  id: string,
  isApproved: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase
    .from("reviews")
    .update({ is_approved: isApproved })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

export async function deleteReviewAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("reviews").delete().eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidateAll();
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Phase 3: Dine-In POS, Floor Tables, KOTs & Settlement               */
/* ------------------------------------------------------------------ */

export async function upsertRestaurantTableAction(
  table: RestaurantTable,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase.from("restaurant_tables").upsert(
    {
      id: table.id,
      table_name: table.table_name.trim(),
      capacity: table.capacity,
      zone: table.zone,
      status: table.status,
      current_order_id: table.current_order_id,
      occupied_since: table.occupied_since,
    },
    { onConflict: "id" },
  );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function deleteRestaurantTableAction(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error } = await supabase
    .from("restaurant_tables")
    .delete()
    .eq("id", id)
    .eq("status", "available");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function upsertPosOrderAndTableAction({
  order,
  table,
}: {
  order: Order;
  table: RestaurantTable | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error: orderErr } = await supabase.from("orders").upsert(
    {
      id: order.id,
      order_number: order.order_number,
      order_type: order.order_type,
      table_id: order.table_id,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      items: order.items,
      subtotal: order.subtotal,
      cgst: order.cgst,
      sgst: order.sgst,
      delivery_fee: order.delivery_fee,
      packaging_fee: order.packaging_fee,
      discount: order.discount,
      grand_total: order.grand_total,
      payment_status: order.payment_status,
      payment_method: order.payment_method,
      payment_breakdown: order.payment_breakdown,
      kot_count: order.kot_count,
      order_status: order.order_status,
    },
    { onConflict: "id" },
  );
  if (orderErr) return { ok: false, error: orderErr.message };

  if (table) {
    const { error: tableErr } = await supabase
      .from("restaurant_tables")
      .update({
        status: table.status,
        current_order_id: table.current_order_id,
        occupied_since: table.occupied_since,
      })
      .eq("id", table.id);
    if (tableErr) return { ok: false, error: tableErr.message };
  }

  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function shiftPosTableAction({
  orderId,
  fromTableId,
  toTable,
}: {
  orderId: string;
  fromTableId: string;
  toTable: RestaurantTable;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error: orderErr } = await supabase
    .from("orders")
    .update({ table_id: toTable.id })
    .eq("id", orderId);
  if (orderErr) return { ok: false, error: orderErr.message };

  const { error: toErr } = await supabase
    .from("restaurant_tables")
    .update({
      status: toTable.status,
      current_order_id: toTable.current_order_id,
      occupied_since: toTable.occupied_since,
    })
    .eq("id", toTable.id);
  if (toErr) return { ok: false, error: toErr.message };

  const { error: fromErr } = await supabase
    .from("restaurant_tables")
    .update({
      status: "available",
      current_order_id: null,
      occupied_since: null,
    })
    .eq("id", fromTableId);
  if (fromErr) return { ok: false, error: fromErr.message };

  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function settlePosOrderAction({
  orderId,
  tableId,
  paymentMethod,
  paymentBreakdown,
}: {
  orderId: string;
  tableId: string | null;
  paymentMethod: PaymentMethod;
  paymentBreakdown: PaymentBreakdown;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const { error: orderErr } = await supabase
    .from("orders")
    .update({
      payment_status: "paid",
      payment_method: paymentMethod,
      payment_breakdown: paymentBreakdown,
      order_status: "completed",
    })
    .eq("id", orderId);
  if (orderErr) return { ok: false, error: orderErr.message };

  if (tableId) {
    const { error: tableErr } = await supabase
      .from("restaurant_tables")
      .update({
        status: "available",
        current_order_id: null,
        occupied_since: null,
      })
      .eq("id", tableId);
    if (tableErr) return { ok: false, error: tableErr.message };
  }

  revalidatePath("/admin", "layout");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Phase 4.3: Online Orders & Rapido Dispatch Board                   */
/* ------------------------------------------------------------------ */

export async function updateOnlineOrderDispatchAction({
  orderId,
  orderStatus,
  rapidoTrackingUrl,
  riderPhone,
}: {
  orderId: string;
  orderStatus: OrderStatus;
  rapidoTrackingUrl?: string | null;
  riderPhone?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, error: authErr } = await requireAuthenticatedClient();
  if (authErr) return { ok: false, error: authErr };
  if (!supabase) return { ok: true };

  const patch: {
    order_status: OrderStatus;
    rapido_tracking_url?: string | null;
    rider_phone?: string | null;
  } = {
    order_status: orderStatus,
  };

  if (rapidoTrackingUrl !== undefined) {
    patch.rapido_tracking_url = rapidoTrackingUrl?.trim() ? rapidoTrackingUrl.trim() : null;
  }
  if (riderPhone !== undefined) {
    patch.rider_phone = riderPhone?.trim() ? riderPhone.trim() : null;
  }

  const { error } = await supabase.from("orders").update(patch).eq("id", orderId);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/admin", "layout");
  revalidatePath("/track-order");
  return { ok: true };
}
