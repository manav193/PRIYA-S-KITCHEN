"use client";

/**
 * Client-side operational persistence for Demo Preview Mode (when `.env.local`
 * Supabase credentials have not been configured yet).
 *
 * Keeps `/admin` edits (settings, pause toggle, coupons, menu stock/variants,
 * reservations, gallery, review approvals) synced live with the public pages.
 */
import { ADMIN_STORE_STORAGE_KEY } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/config";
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

export interface DemoStoreOverrides {
  settings?: Settings;
  menuItems?: MenuItem[];
  coupons?: Coupon[];
  tables?: RestaurantTable[];
  orders?: Order[];
  reservations?: Reservation[];
  gallery?: GalleryImage[];
  reviews?: Review[];
}

export const DEMO_STORE_EVENT = "pk:demo-store-updated";

export function readDemoStore(): DemoStoreOverrides {
  if (typeof window === "undefined" || isSupabaseConfigured) return {};
  try {
    const raw = window.localStorage.getItem(ADMIN_STORE_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as DemoStoreOverrides;
  } catch {
    return {};
  }
}

export function writeDemoStore(patch: Partial<DemoStoreOverrides>): void {
  if (typeof window === "undefined" || isSupabaseConfigured) return;
  try {
    const current = readDemoStore();
    const next: DemoStoreOverrides = { ...current, ...patch };
    window.localStorage.setItem(ADMIN_STORE_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(DEMO_STORE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDemoStore(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ADMIN_STORE_STORAGE_KEY);
    window.dispatchEvent(new Event(DEMO_STORE_EVENT));
  } catch {
    // Ignore
  }
}

export function subscribeDemoStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === ADMIN_STORE_STORAGE_KEY) callback();
  };
  window.addEventListener(DEMO_STORE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(DEMO_STORE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}
