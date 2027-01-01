"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Coupon,
  GalleryCategory,
  GalleryImage,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  PaymentBreakdown,
  PaymentMethod,
  Reservation,
  ReservationStatus,
  RestaurantTable,
  Review,
  Settings,
  TableZone,
} from "@/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import {
  clearDemoStore,
  readDemoStore,
  subscribeDemoStore,
  writeDemoStore,
} from "@/lib/demoStore";
import {
  normalizeCouponRow,
  normalizeMenuItemsRows,
  normalizeOrderRow,
  normalizeSettingsRow,
  normalizeTableRow,
} from "@/lib/normalizers";
import { calculatePosTotals, generateUniquePosOrderNumber } from "@/lib/posMath";
import { safeRandomUUID } from "@/lib/uuid";
import {
  deleteCouponAction,
  deleteGalleryImageAction,
  deleteMenuItemAction,
  deleteRestaurantTableAction,
  deleteReviewAction,
  insertGalleryImageAction,
  saveSettingsAction,
  settlePosOrderAction,
  shiftPosTableAction,
  toggleOnlineOpenAction,
  updateOnlineOrderDispatchAction,
  updateReservationStatusAction,
  updateReviewApprovalAction,
  upsertCouponAction,
  upsertMenuItemAction,
  upsertPosOrderAndTableAction,
  upsertRestaurantTableAction,
} from "@/app/admin/actions";

export interface AdminInitialData {
  settings: Settings;
  menuItems: MenuItem[];
  coupons: Coupon[];
  tables: RestaurantTable[];
  orders: Order[];
  reservations: Reservation[];
  gallery: GalleryImage[];
  reviews: Review[];
}

export interface DraftKotLine {
  line_id: string;
  item_id: string;
  name: string;
  variant_label: string;
  price: number;
  qty: number;
  notes: string;
  is_veg?: boolean;
}

export interface FiredKotResult {
  order: Order;
  tableName: string;
  kotBatch: number;
  firedItems: OrderItem[];
  firedAt: string;
}

interface ToastNotice {
  id: number;
  tone: "success" | "error";
  message: string;
}

interface AdminContextValue extends AdminInitialData {
  isDemoMode: boolean;
  isBusy: boolean;
  isRefreshing: boolean;
  lastSyncedAt: string | null;
  realtimeConnected: boolean;
  chimeMuted: boolean;
  setChimeMuted: (muted: boolean) => void;
  playOrderChime: () => void;
  refreshAdminData: () => Promise<void>;
  toast: ToastNotice | null;
  dismissToast: () => void;
  // Store & coupons & menu
  saveSettings: (next: Settings) => Promise<boolean>;
  toggleOnlineOrders: (isOpen: boolean) => Promise<void>;
  upsertCoupon: (
    coupon: Omit<Coupon, "id" | "created_at"> & { id?: string; created_at?: string },
  ) => Promise<boolean>;
  toggleCouponFlag: (id: string, field: "is_active" | "show_in_cart", value: boolean) => Promise<void>;
  removeCoupon: (id: string) => Promise<void>;
  upsertMenuItem: (
    item: Omit<MenuItem, "id" | "created_at"> & { id?: string; created_at?: string },
  ) => Promise<boolean>;
  toggleDishAvailability: (id: string, isAvailable: boolean) => Promise<void>;
  toggleDishBestseller: (id: string, isBestseller: boolean) => Promise<void>;
  removeMenuItem: (id: string) => Promise<void>;
  // Operations
  setReservationStatus: (id: string, status: ReservationStatus) => Promise<void>;
  addGalleryPhoto: (input: {
    image_url: string;
    category: GalleryCategory;
    caption: string;
  }) => Promise<boolean>;
  removeGalleryPhoto: (id: string) => Promise<void>;
  setReviewApproval: (id: string, isApproved: boolean) => Promise<void>;
  removeReview: (id: string) => Promise<void>;
  // Phase 3: Dine-In POS & Table Floor Management
  upsertTable: (input: {
    id?: string;
    table_name: string;
    capacity: number;
    zone: TableZone;
  }) => Promise<boolean>;
  removeTable: (id: string) => Promise<boolean>;
  firePosKot: (input: {
    orderType: "dine_in" | "takeaway";
    tableId: string | null;
    existingOrderId: string | null;
    customerName: string;
    customerPhone?: string;
    draftLines: DraftKotLine[];
    includePackaging?: boolean;
  }) => Promise<FiredKotResult | null>;
  applyPosOrderDiscount: (orderId: string, discountAmount: number) => Promise<Order | null>;
  updatePosOrderGuest: (
    orderId: string,
    customerName: string,
    customerPhone?: string,
  ) => Promise<void>;
  adjustFiredPosLine: (orderId: string, lineId: string, delta: number) => Promise<Order | null>;
  shiftPosTable: (fromTableId: string, toTableId: string) => Promise<boolean>;
  markPosTableBilled: (orderId: string, orderOverride?: Order) => Promise<Order | null>;
  settlePosOrder: (input: {
    orderId: string;
    paymentMethod: PaymentMethod;
    paymentBreakdown: PaymentBreakdown;
  }) => Promise<Order | null>;
  // Phase 4.3: Online Orders & Rapido Dispatch
  dispatchOnlineOrder: (input: {
    orderId: string;
    orderStatus: OrderStatus;
    rapidoTrackingUrl?: string | null;
    riderPhone?: string | null;
  }) => Promise<boolean>;
  resetDemoData: () => void;
}

const CHIME_MUTED_STORAGE_KEY = "pk_chime_muted_v1";

function ensureAudioContext(
  ctxRef: React.MutableRefObject<AudioContext | null>,
): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!ctxRef.current || ctxRef.current.state === "closed") {
      ctxRef.current = new AudioCtx();
    }
    return ctxRef.current;
  } catch {
    return null;
  }
}

async function triggerWebAudioChime(
  ctxRef: React.MutableRefObject<AudioContext | null>,
): Promise<boolean> {
  const ctx = ensureAudioContext(ctxRef);
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    if (ctx.state !== "running") return false;

    const now = ctx.currentTime;
    const notes = [659.25, 987.77]; // E5 -> B5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.58);
    });
    return true;
  } catch {
    // Ignore browser autoplay restrictions before first user interaction
    return false;
  }
}

function isNewPaidOnlineOrder(order: Order): boolean {
  return (
    (order.order_type === "online_delivery" || order.order_type === "takeaway") &&
    order.payment_status === "paid" &&
    (order.order_status === "preparing" || order.order_status === "running")
  );
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({
  initial,
  children,
}: {
  initial: AdminInitialData;
  children: ReactNode;
}) {
  const isDemoMode = !isSupabaseConfigured;

  const [settings, setSettings] = useState<Settings>(initial.settings);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(initial.menuItems);
  const [coupons, setCoupons] = useState<Coupon[]>(initial.coupons);
  const [tables, setTables] = useState<RestaurantTable[]>(initial.tables);
  const [orders, setOrders] = useState<Order[]>(initial.orders);
  const [reservations, setReservations] = useState<Reservation[]>(initial.reservations);
  const [gallery, setGallery] = useState<GalleryImage[]>(initial.gallery);
  const [reviews, setReviews] = useState<Review[]>(initial.reviews);

  const [isBusy, setIsBusy] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [chimeMuted, setChimeMutedState] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const chimeMutedRef = useRef(chimeMuted);
  chimeMutedRef.current = chimeMuted;

  // Hydrate mute preference & unlock Web Audio on first staff interaction
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CHIME_MUTED_STORAGE_KEY);
      if (saved === "1") setChimeMutedState(true);
    } catch {
      // Ignore storage restrictions on locked-down POS WebViews
    }

    const unlockAudio = () => {
      const ctx = ensureAudioContext(audioCtxRef);
      if (ctx && ctx.state === "suspended") {
        void ctx.resume().catch(() => undefined);
      }
    };

    window.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });
    window.addEventListener("keydown", unlockAudio, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
    };
  }, []);

  const setChimeMuted = useCallback((muted: boolean) => {
    setChimeMutedState(muted);
    try {
      window.localStorage.setItem(CHIME_MUTED_STORAGE_KEY, muted ? "1" : "0");
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const seenPaidOrderIdsRef = useRef<Set<string>>(
    new Set(initial.orders.filter(isNewPaidOnlineOrder).map((o) => o.id)),
  );
  const refreshInFlightRef = useRef(false);

  const notify = useCallback((message: string, tone: "success" | "error" = "success") => {
    setToast({ id: Date.now(), tone, message });
  }, []);

  const playOrderChime = useCallback(() => {
    void triggerWebAudioChime(audioCtxRef);
  }, []);

  const announceNewPaidOrders = useCallback(
    (incomingOrders: Order[]) => {
      const newlyArrived = incomingOrders.filter(
        (o) => isNewPaidOnlineOrder(o) && !seenPaidOrderIdsRef.current.has(o.id),
      );
      if (newlyArrived.length === 0) return;

      for (const o of newlyArrived) {
        seenPaidOrderIdsRef.current.add(o.id);
      }

      if (!chimeMutedRef.current) {
        void triggerWebAudioChime(audioCtxRef);
      }

      const latest = newlyArrived[0];
      notify(
        newlyArrived.length === 1
          ? `New prepaid order ${latest.order_number} from ${latest.customer_name} (₹${latest.grand_total})!`
          : `${newlyArrived.length} new prepaid online orders received!`,
      );
    },
    [notify],
  );

  useEffect(() => {
    setLastSyncedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const refreshAdminData = useCallback(async () => {
    if (refreshInFlightRef.current) return;
    refreshInFlightRef.current = true;
    setIsRefreshing(true);

    try {
      if (isDemoMode) {
        const stored = readDemoStore();
        if (stored.settings) setSettings(stored.settings);
        if (stored.menuItems) setMenuItems(stored.menuItems);
        if (stored.coupons) setCoupons(stored.coupons);
        if (stored.tables) setTables(stored.tables);
        if (stored.orders) {
          setOrders(stored.orders);
          announceNewPaidOrders(stored.orders);
        }
        if (stored.reservations) setReservations(stored.reservations);
        if (stored.gallery) setGallery(stored.gallery);
        if (stored.reviews) setReviews(stored.reviews);
        setLastSyncedAt(new Date().toISOString());
        return;
      }

      const supabase = createBrowserSupabase();
      if (!supabase) return;

      const [
        ordersRes,
        reservationsRes,
        reviewsRes,
        menuRes,
        settingsRes,
        couponsRes,
        tablesRes,
      ] = await Promise.all([
        supabase
          .from("orders")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("reservations")
          .select("*")
          .order("reservation_date", { ascending: true })
          .order("created_at", { ascending: false }),
        supabase
          .from("reviews")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("menu_items")
          .select("*")
          .order("created_at", { ascending: true })
          .order("name", { ascending: true }),
        supabase.from("settings").select("*").limit(1).maybeSingle(),
        supabase
          .from("coupons")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("restaurant_tables")
          .select("*")
          .order("created_at", { ascending: true }),
      ]);

      if (!ordersRes.error && ordersRes.data) {
        const normalizedOrders = ordersRes.data.map((o) =>
          normalizeOrderRow(o as unknown as Record<string, unknown>),
        );
        setOrders(normalizedOrders);
        announceNewPaidOrders(normalizedOrders);
      }
      if (!reservationsRes.error && reservationsRes.data) {
        setReservations(reservationsRes.data);
      }
      if (!reviewsRes.error && reviewsRes.data) {
        setReviews(reviewsRes.data);
      }
      if (!menuRes.error && menuRes.data && menuRes.data.length > 0) {
        setMenuItems(normalizeMenuItemsRows(menuRes.data));
      }
      if (!settingsRes.error && settingsRes.data) {
        setSettings(
          normalizeSettingsRow(settingsRes.data as unknown as Record<string, unknown>),
        );
      }
      if (!couponsRes.error && couponsRes.data) {
        setCoupons(couponsRes.data.map(normalizeCouponRow));
      }
      if (!tablesRes.error && tablesRes.data && tablesRes.data.length > 0) {
        setTables(tablesRes.data.map(normalizeTableRow));
      }

      setLastSyncedAt(new Date().toISOString());
    } finally {
      refreshInFlightRef.current = false;
      setIsRefreshing(false);
    }
  }, [isDemoMode, announceNewPaidOrders]);

  // Hydrate & sync Demo Preview Mode overrides from localStorage
  useEffect(() => {
    if (!isDemoMode) return;
    const sync = () => {
      const stored = readDemoStore();
      if (stored.settings) setSettings(stored.settings);
      if (stored.menuItems) setMenuItems(stored.menuItems);
      if (stored.coupons) setCoupons(stored.coupons);
      if (stored.tables) setTables(stored.tables);
      if (stored.orders) {
        setOrders(stored.orders);
        announceNewPaidOrders(stored.orders);
      }
      if (stored.reservations) setReservations(stored.reservations);
      if (stored.gallery) setGallery(stored.gallery);
      if (stored.reviews) setReviews(stored.reviews);
      setLastSyncedAt(new Date().toISOString());
    };
    sync();
    return subscribeDemoStore(sync);
  }, [isDemoMode, announceNewPaidOrders]);

  // Supabase Realtime (`admin-live-sync`) + 10s visible fallback polling + focus sync
  useEffect(() => {
    if (isDemoMode) return;
    const supabase = createBrowserSupabase();
    if (!supabase) return;

    let debounceTimer: number | null = null;
    const scheduleRefresh = () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void refreshAdminData();
      }, 300);
    };

    const channel = supabase
      .channel("admin-live-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        (payload) => {
          if (
            (payload.eventType === "INSERT" || payload.eventType === "UPDATE") &&
            payload.new &&
            typeof payload.new === "object"
          ) {
            const incoming = normalizeOrderRow(payload.new as Record<string, unknown>);
            announceNewPaidOrders([incoming]);
          }
          scheduleRefresh();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "reservations" },
        () => {
          scheduleRefresh();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "restaurant_tables" },
        () => {
          scheduleRefresh();
        },
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshAdminData();
      }
    }, 10_000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        void refreshAdminData();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      setRealtimeConnected(false);
      void supabase.removeChannel(channel);
    };
  }, [isDemoMode, refreshAdminData, announceNewPaidOrders]);

  /* ------------------------------------------------------------------ */
  /* Store Settings, Coupons, Menu & Operations                         */
  /* ------------------------------------------------------------------ */

  const saveSettings = useCallback(
    async (next: Settings): Promise<boolean> => {
      const normalized: Settings = {
        ...next,
        id: 1,
        opening_time: next.lunch_open,
        closing_time: next.dinner_close,
      };
      setIsBusy(true);
      try {
        if (isDemoMode) {
          setSettings(normalized);
          writeDemoStore({ settings: normalized });
          notify("Store & delivery settings saved (live in storefront).");
          return true;
        }
        const res = await saveSettingsAction(normalized);
        if (!res.ok) {
          notify(res.error, "error");
          return false;
        }
        setSettings(normalized);
        notify("Store & delivery settings updated in Supabase.");
        return true;
      } finally {
        setIsBusy(false);
      }
    },
    [isDemoMode, notify],
  );

  const toggleOnlineOrders = useCallback(
    async (isOpen: boolean) => {
      const next = { ...settings, is_online_open: isOpen };
      setSettings(next);
      if (isDemoMode) {
        writeDemoStore({ settings: next });
        notify(
          isOpen
            ? "Online ordering resumed."
            : "Emergency pause enabled — online orders stopped (Dine-In POS remains active).",
        );
        return;
      }
      const res = await toggleOnlineOpenAction(isOpen);
      if (!res.ok) {
        setSettings(settings);
        notify(res.error, "error");
        return;
      }
      notify(isOpen ? "Online ordering resumed." : "Online ordering paused.");
    },
    [settings, isDemoMode, notify],
  );

  const upsertCoupon = useCallback(
    async (
      input: Omit<Coupon, "id" | "created_at"> & { id?: string; created_at?: string },
    ): Promise<boolean> => {
      const code = input.code.trim().toUpperCase();
      if (code.length < 3) {
        notify("Promo code must be at least 3 characters.", "error");
        return false;
      }
      const duplicate = coupons.find((c) => c.code.toUpperCase() === code && c.id !== input.id);
      if (duplicate) {
        notify(`A coupon with code "${code}" already exists.`, "error");
        return false;
      }

      const full: Coupon = {
        ...input,
        id: input.id ?? safeRandomUUID(),
        code,
        created_at: input.created_at ?? new Date().toISOString(),
      };

      setIsBusy(true);
      try {
        if (!isDemoMode) {
          const res = await upsertCouponAction(full);
          if (!res.ok) {
            notify(res.error, "error");
            return false;
          }
        }
        const exists = coupons.some((c) => c.id === full.id);
        const nextList = exists
          ? coupons.map((c) => (c.id === full.id ? full : c))
          : [full, ...coupons];
        setCoupons(nextList);
        if (isDemoMode) writeDemoStore({ coupons: nextList });
        notify(`Promo code ${full.code} saved.`);
        return true;
      } finally {
        setIsBusy(false);
      }
    },
    [coupons, isDemoMode, notify],
  );

  const toggleCouponFlag = useCallback(
    async (id: string, field: "is_active" | "show_in_cart", value: boolean) => {
      const target = coupons.find((c) => c.id === id);
      if (!target) return;
      const updated = { ...target, [field]: value };
      const nextList = coupons.map((c) => (c.id === id ? updated : c));
      setCoupons(nextList);

      if (isDemoMode) {
        writeDemoStore({ coupons: nextList });
        notify(`${target.code} updated.`);
        return;
      }
      const res = await upsertCouponAction(updated);
      if (!res.ok) {
        setCoupons(coupons);
        notify(res.error, "error");
      }
    },
    [coupons, isDemoMode, notify],
  );

  const removeCoupon = useCallback(
    async (id: string) => {
      const target = coupons.find((c) => c.id === id);
      const nextList = coupons.filter((c) => c.id !== id);
      setCoupons(nextList);
      if (isDemoMode) {
        writeDemoStore({ coupons: nextList });
        notify(`Deleted promo code ${target?.code ?? ""}.`);
        return;
      }
      const res = await deleteCouponAction(id);
      if (!res.ok) {
        setCoupons(coupons);
        notify(res.error, "error");
        return;
      }
      notify(`Deleted promo code ${target?.code ?? ""}.`);
    },
    [coupons, isDemoMode, notify],
  );

  const upsertMenuItem = useCallback(
    async (
      input: Omit<MenuItem, "id" | "created_at"> & { id?: string; created_at?: string },
    ): Promise<boolean> => {
      const cleanVariants = input.variants.filter((v) => v.label.trim() && v.price >= 0);
      if (cleanVariants.length === 0) {
        notify("Please provide at least one valid portion price.", "error");
        return false;
      }
      const full: MenuItem = {
        ...input,
        id: input.id ?? safeRandomUUID(),
        name: input.name.trim(),
        description: input.description.trim(),
        variants: cleanVariants,
        price: cleanVariants[0].price,
        created_at: input.created_at ?? new Date().toISOString(),
      };

      setIsBusy(true);
      try {
        if (!isDemoMode) {
          const res = await upsertMenuItemAction(full);
          if (!res.ok) {
            notify(res.error, "error");
            return false;
          }
        }
        const exists = menuItems.some((m) => m.id === full.id);
        const nextList = exists
          ? menuItems.map((m) => (m.id === full.id ? full : m))
          : [full, ...menuItems];
        setMenuItems(nextList);
        if (isDemoMode) writeDemoStore({ menuItems: nextList });
        notify(`Saved "${full.name}".`);
        return true;
      } finally {
        setIsBusy(false);
      }
    },
    [menuItems, isDemoMode, notify],
  );

  const toggleDishAvailability = useCallback(
    async (id: string, isAvailable: boolean) => {
      const target = menuItems.find((m) => m.id === id);
      if (!target) return;
      const updated = { ...target, is_available: isAvailable };
      const nextList = menuItems.map((m) => (m.id === id ? updated : m));
      setMenuItems(nextList);

      if (isDemoMode) {
        writeDemoStore({ menuItems: nextList });
        notify(
          isAvailable ? `"${target.name}" marked In Stock.` : `"${target.name}" marked Out of Stock.`,
        );
        return;
      }
      const res = await upsertMenuItemAction(updated);
      if (!res.ok) {
        setMenuItems(menuItems);
        notify(res.error, "error");
      }
    },
    [menuItems, isDemoMode, notify],
  );

  const toggleDishBestseller = useCallback(
    async (id: string, isBestseller: boolean) => {
      const target = menuItems.find((m) => m.id === id);
      if (!target) return;
      const updated = { ...target, is_bestseller: isBestseller };
      const nextList = menuItems.map((m) => (m.id === id ? updated : m));
      setMenuItems(nextList);

      if (isDemoMode) {
        writeDemoStore({ menuItems: nextList });
        return;
      }
      const res = await upsertMenuItemAction(updated);
      if (!res.ok) {
        setMenuItems(menuItems);
        notify(res.error, "error");
      }
    },
    [menuItems, isDemoMode, notify],
  );

  const removeMenuItem = useCallback(
    async (id: string) => {
      const target = menuItems.find((m) => m.id === id);
      const nextList = menuItems.filter((m) => m.id !== id);
      setMenuItems(nextList);
      if (isDemoMode) {
        writeDemoStore({ menuItems: nextList });
        notify(`Removed "${target?.name ?? "dish"}" from menu.`);
        return;
      }
      const res = await deleteMenuItemAction(id);
      if (!res.ok) {
        setMenuItems(menuItems);
        notify(res.error, "error");
        return;
      }
      notify(`Removed "${target?.name ?? "dish"}" from menu.`);
    },
    [menuItems, isDemoMode, notify],
  );

  const setReservationStatus = useCallback(
    async (id: string, status: ReservationStatus) => {
      const nextList = reservations.map((r) => (r.id === id ? { ...r, status } : r));
      setReservations(nextList);
      if (isDemoMode) {
        writeDemoStore({ reservations: nextList });
        notify(`Reservation marked ${status}.`);
        return;
      }
      const res = await updateReservationStatusAction(id, status);
      if (!res.ok) {
        setReservations(reservations);
        notify(res.error, "error");
        return;
      }
      notify(`Reservation marked ${status}.`);
    },
    [reservations, isDemoMode, notify],
  );

  const addGalleryPhoto = useCallback(
    async (input: {
      image_url: string;
      category: GalleryCategory;
      caption: string;
    }): Promise<boolean> => {
      const item: GalleryImage = {
        id: safeRandomUUID(),
        image_url: input.image_url.trim(),
        category: input.category,
        caption: input.caption.trim(),
        created_at: new Date().toISOString(),
      };
      setIsBusy(true);
      try {
        if (!isDemoMode) {
          const res = await insertGalleryImageAction(item);
          if (!res.ok) {
            notify(res.error, "error");
            return false;
          }
        }
        const nextList = [item, ...gallery];
        setGallery(nextList);
        if (isDemoMode) writeDemoStore({ gallery: nextList });
        notify("Photograph added to gallery.");
        return true;
      } finally {
        setIsBusy(false);
      }
    },
    [gallery, isDemoMode, notify],
  );

  const removeGalleryPhoto = useCallback(
    async (id: string) => {
      const nextList = gallery.filter((g) => g.id !== id);
      setGallery(nextList);
      if (isDemoMode) {
        writeDemoStore({ gallery: nextList });
        notify("Photograph removed from gallery.");
        return;
      }
      const res = await deleteGalleryImageAction(id);
      if (!res.ok) {
        setGallery(gallery);
        notify(res.error, "error");
        return;
      }
      notify("Photograph removed from gallery.");
    },
    [gallery, isDemoMode, notify],
  );

  const setReviewApproval = useCallback(
    async (id: string, isApproved: boolean) => {
      const nextList = reviews.map((r) => (r.id === id ? { ...r, is_approved: isApproved } : r));
      setReviews(nextList);
      if (isDemoMode) {
        writeDemoStore({ reviews: nextList });
        notify(isApproved ? "Guest review approved & published." : "Guest review hidden.");
        return;
      }
      const res = await updateReviewApprovalAction(id, isApproved);
      if (!res.ok) {
        setReviews(reviews);
        notify(res.error, "error");
        return;
      }
      notify(isApproved ? "Guest review approved & published." : "Guest review hidden.");
    },
    [reviews, isDemoMode, notify],
  );

  const removeReview = useCallback(
    async (id: string) => {
      const nextList = reviews.filter((r) => r.id !== id);
      setReviews(nextList);
      if (isDemoMode) {
        writeDemoStore({ reviews: nextList });
        notify("Review deleted.");
        return;
      }
      const res = await deleteReviewAction(id);
      if (!res.ok) {
        setReviews(reviews);
        notify(res.error, "error");
        return;
      }
      notify("Review deleted.");
    },
    [reviews, isDemoMode, notify],
  );

  /* ------------------------------------------------------------------ */
  /* Phase 3: Dine-In POS, Floor Plan, Multi-Batch KOT & Settlement     */
  /* ------------------------------------------------------------------ */

  const upsertTable = useCallback(
    async (input: {
      id?: string;
      table_name: string;
      capacity: number;
      zone: TableZone;
    }): Promise<boolean> => {
      const cleanName = input.table_name.trim();
      if (!cleanName) {
        notify("Table name is required.", "error");
        return false;
      }
      const duplicate = tables.find(
        (t) => t.table_name.toLowerCase() === cleanName.toLowerCase() && t.id !== input.id,
      );
      if (duplicate) {
        notify(`"${cleanName}" already exists on the floor.`, "error");
        return false;
      }

      const existing = input.id ? tables.find((t) => t.id === input.id) : null;
      const full: RestaurantTable = {
        id: existing?.id ?? safeRandomUUID(),
        table_name: cleanName,
        capacity: Math.max(1, Math.min(30, Math.floor(Number(input.capacity) || 2))),
        zone: input.zone,
        status: existing?.status ?? "available",
        current_order_id: existing?.current_order_id ?? null,
        occupied_since: existing?.occupied_since ?? null,
        created_at: existing?.created_at ?? new Date().toISOString(),
      };

      setIsBusy(true);
      try {
        if (!isDemoMode) {
          const res = await upsertRestaurantTableAction(full);
          if (!res.ok) {
            notify(res.error, "error");
            return false;
          }
        }
        const nextTables = existing
          ? tables.map((t) => (t.id === full.id ? full : t))
          : [...tables, full];
        setTables(nextTables);
        if (isDemoMode) writeDemoStore({ tables: nextTables });
        notify(existing ? `Updated ${full.table_name}.` : `Added ${full.table_name} (${full.zone}).`);
        return true;
      } finally {
        setIsBusy(false);
      }
    },
    [tables, isDemoMode, notify],
  );

  const removeTable = useCallback(
    async (id: string): Promise<boolean> => {
      const target = tables.find((t) => t.id === id);
      if (!target) return false;
      if (target.status !== "available" || target.current_order_id) {
        notify(`Cannot delete ${target.table_name} while occupied or billed.`, "error");
        return false;
      }

      const nextTables = tables.filter((t) => t.id !== id);
      setTables(nextTables);
      if (isDemoMode) {
        writeDemoStore({ tables: nextTables });
        notify(`Removed ${target.table_name} from floor plan.`);
        return true;
      }

      const res = await deleteRestaurantTableAction(id);
      if (!res.ok) {
        setTables(tables);
        notify(res.error, "error");
        return false;
      }
      notify(`Removed ${target.table_name} from floor plan.`);
      return true;
    },
    [tables, isDemoMode, notify],
  );

  const firePosKot = useCallback(
    async (input: {
      orderType: "dine_in" | "takeaway";
      tableId: string | null;
      existingOrderId: string | null;
      customerName: string;
      customerPhone?: string;
      draftLines: DraftKotLine[];
      includePackaging?: boolean;
    }): Promise<FiredKotResult | null> => {
      if (input.draftLines.length === 0) {
        notify("Add at least one dish to the draft KOT first.", "error");
        return null;
      }

      const nowIso = new Date().toISOString();
      const existingOrder = input.existingOrderId
        ? orders.find((o) => o.id === input.existingOrderId) ?? null
        : null;

      const prevMaxBatch = existingOrder
        ? existingOrder.items.reduce((max, i) => Math.max(max, i.kot_batch), existingOrder.kot_count)
        : 0;
      const nextKotBatch = prevMaxBatch + 1;

      const firedItems: OrderItem[] = input.draftLines.map((d) => ({
        line_id: d.line_id || safeRandomUUID(),
        item_id: d.item_id,
        name: d.name,
        variant_label: d.variant_label,
        price: d.price,
        qty: d.qty,
        notes: d.notes.trim(),
        kot_batch: nextKotBatch,
        added_at: nowIso,
        is_veg: d.is_veg,
      }));

      const mergedItems = existingOrder ? [...existingOrder.items, ...firedItems] : firedItems;
      const pkgFee =
        input.orderType === "takeaway" && input.includePackaging
          ? settings.packaging_fee
          : existingOrder?.packaging_fee ?? 0;

      const totals = calculatePosTotals({
        items: mergedItems,
        discount: existingOrder?.discount ?? 0,
        gstPercent: settings.gst_percent,
        packagingFee: pkgFee,
      });

      const orderNumber = existingOrder
        ? existingOrder.order_number
        : generateUniquePosOrderNumber(orders.map((o) => o.order_number));
      const updatedOrder: Order = existingOrder
        ? {
            ...existingOrder,
            customer_name: input.customerName.trim() || existingOrder.customer_name || "Walk-in",
            customer_phone: input.customerPhone?.trim() ?? existingOrder.customer_phone,
            items: mergedItems,
            subtotal: totals.subtotal,
            cgst: totals.cgst,
            sgst: totals.sgst,
            packaging_fee: totals.packagingFee,
            discount: totals.discount,
            grand_total: totals.grandTotal,
            kot_count: nextKotBatch,
            order_status: "running",
            updated_at: nowIso,
          }
        : {
            id: safeRandomUUID(),
            order_number: orderNumber,
            order_type: input.orderType,
            table_id: input.tableId,
            customer_name:
              input.customerName.trim() ||
              (input.orderType === "takeaway" ? "Walk-in Counter" : "Walk-in Guests"),
            customer_phone: input.customerPhone?.trim() ?? "",
            delivery_address: null,
            delivery_lat: null,
            delivery_lng: null,
            distance_km: null,
            items: mergedItems,
            subtotal: totals.subtotal,
            cgst: totals.cgst,
            sgst: totals.sgst,
            delivery_fee: 0,
            packaging_fee: totals.packagingFee,
            discount: totals.discount,
            grand_total: totals.grandTotal,
            payment_status: "pending",
            payment_method: "cash",
            payment_breakdown: null,
            kot_count: 1,
            razorpay_order_id: null,
            razorpay_payment_id: null,
            order_status: "running",
            rapido_tracking_url: null,
            rider_phone: null,
            created_at: nowIso,
            updated_at: nowIso,
          };

      const targetTable = input.tableId ? tables.find((t) => t.id === input.tableId) ?? null : null;
      const updatedTable: RestaurantTable | null = targetTable
        ? {
            ...targetTable,
            status: "occupied",
            current_order_id: updatedOrder.id,
            occupied_since: targetTable.occupied_since ?? nowIso,
          }
        : null;

      setIsBusy(true);
      try {
        if (!isDemoMode) {
          const res = await upsertPosOrderAndTableAction({
            order: updatedOrder,
            table: updatedTable,
          });
          if (!res.ok) {
            notify(res.error, "error");
            return null;
          }
        }

        const nextOrders = existingOrder
          ? orders.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
          : [updatedOrder, ...orders];
        const nextTables = updatedTable
          ? tables.map((t) => (t.id === updatedTable.id ? updatedTable : t))
          : tables;

        setOrders(nextOrders);
        if (updatedTable) setTables(nextTables);

        if (isDemoMode) {
          writeDemoStore({ orders: nextOrders, tables: nextTables });
        }

        const label = updatedTable ? updatedTable.table_name : "Walk-in Takeaway";
        notify(`KOT #${nextKotBatch} sent to kitchen for ${label}.`);

        return {
          order: updatedOrder,
          tableName: label,
          kotBatch: nextKotBatch,
          firedItems,
          firedAt: nowIso,
        };
      } finally {
        setIsBusy(false);
      }
    },
    [orders, tables, settings, isDemoMode, notify],
  );

  const applyPosOrderDiscount = useCallback(
    async (orderId: string, discountAmount: number): Promise<Order | null> => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return null;

      const totals = calculatePosTotals({
        items: target.items,
        discount: discountAmount,
        gstPercent: settings.gst_percent,
        packagingFee: target.packaging_fee,
      });

      const updated: Order = {
        ...target,
        subtotal: totals.subtotal,
        discount: totals.discount,
        cgst: totals.cgst,
        sgst: totals.sgst,
        grand_total: totals.grandTotal,
        updated_at: new Date().toISOString(),
      };

      const nextOrders = orders.map((o) => (o.id === orderId ? updated : o));
      setOrders(nextOrders);

      if (isDemoMode) {
        writeDemoStore({ orders: nextOrders });
      } else {
        const res = await upsertPosOrderAndTableAction({ order: updated, table: null });
        if (!res.ok) {
          setOrders(orders);
          notify(res.error, "error");
          return null;
        }
      }
      notify(
        totals.discount > 0
          ? `Discount of ₹${totals.discount} applied.`
          : "Discount cleared from bill.",
      );
      return updated;
    },
    [orders, settings.gst_percent, isDemoMode, notify],
  );

  const updatePosOrderGuest = useCallback(
    async (orderId: string, customerName: string, customerPhone = "") => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const updated: Order = {
        ...target,
        customer_name: customerName.trim() || "Walk-in Guests",
        customer_phone: customerPhone.trim(),
        updated_at: new Date().toISOString(),
      };
      const nextOrders = orders.map((o) => (o.id === orderId ? updated : o));
      setOrders(nextOrders);
      if (isDemoMode) {
        writeDemoStore({ orders: nextOrders });
      } else {
        await upsertPosOrderAndTableAction({ order: updated, table: null });
      }
    },
    [orders, isDemoMode],
  );

  const adjustFiredPosLine = useCallback(
    async (orderId: string, lineId: string, delta: number): Promise<Order | null> => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return null;

      const nextItems = target.items.flatMap((line) => {
        if (line.line_id !== lineId) return [line];
        const nextQty = line.qty + delta;
        return nextQty > 0 ? [{ ...line, qty: nextQty }] : [];
      });

      // If every single fired item was voided, cancel order & release table
      if (nextItems.length === 0) {
        const cancelled: Order = {
          ...target,
          items: [],
          subtotal: 0,
          cgst: 0,
          sgst: 0,
          discount: 0,
          grand_total: 0,
          order_status: "cancelled",
          updated_at: new Date().toISOString(),
        };
        const freedTable = target.table_id
          ? tables.find((t) => t.id === target.table_id) ?? null
          : null;
        const resetTable: RestaurantTable | null = freedTable
          ? {
              ...freedTable,
              status: "available",
              current_order_id: null,
              occupied_since: null,
            }
          : null;

        const nextOrders = orders.map((o) => (o.id === orderId ? cancelled : o));
        const nextTables = resetTable
          ? tables.map((t) => (t.id === resetTable.id ? resetTable : t))
          : tables;

        setOrders(nextOrders);
        if (resetTable) setTables(nextTables);
        if (isDemoMode) {
          writeDemoStore({ orders: nextOrders, tables: nextTables });
        } else {
          const res = await upsertPosOrderAndTableAction({ order: cancelled, table: resetTable });
          if (!res.ok) {
            setOrders(orders);
            if (resetTable) setTables(tables);
            notify(res.error, "error");
            return target;
          }
        }
        notify("All items voided — table released.");
        return null;
      }

      const totals = calculatePosTotals({
        items: nextItems,
        discount: target.discount,
        gstPercent: settings.gst_percent,
        packagingFee: target.packaging_fee,
      });

      const updated: Order = {
        ...target,
        items: nextItems,
        subtotal: totals.subtotal,
        discount: totals.discount,
        cgst: totals.cgst,
        sgst: totals.sgst,
        grand_total: totals.grandTotal,
        updated_at: new Date().toISOString(),
      };

      const nextOrders = orders.map((o) => (o.id === orderId ? updated : o));
      setOrders(nextOrders);
      if (isDemoMode) {
        writeDemoStore({ orders: nextOrders });
      } else {
        const res = await upsertPosOrderAndTableAction({ order: updated, table: null });
        if (!res.ok) {
          setOrders(orders);
          notify(res.error, "error");
          return target;
        }
      }
      return updated;
    },
    [orders, tables, settings.gst_percent, isDemoMode, notify],
  );

  const shiftPosTable = useCallback(
    async (fromTableId: string, toTableId: string): Promise<boolean> => {
      if (fromTableId === toTableId) return false;
      const fromTable = tables.find((t) => t.id === fromTableId);
      const toTable = tables.find((t) => t.id === toTableId);

      if (!fromTable || !fromTable.current_order_id) {
        notify("Source table does not have an active running order.", "error");
        return false;
      }
      if (!toTable || toTable.status !== "available") {
        notify("Destination table must be available.", "error");
        return false;
      }

      const orderId = fromTable.current_order_id;
      const updatedTo: RestaurantTable = {
        ...toTable,
        status: fromTable.status,
        current_order_id: orderId,
        occupied_since: fromTable.occupied_since ?? new Date().toISOString(),
      };
      const updatedFrom: RestaurantTable = {
        ...fromTable,
        status: "available",
        current_order_id: null,
        occupied_since: null,
      };

      setIsBusy(true);
      try {
        if (!isDemoMode) {
          const res = await shiftPosTableAction({
            orderId,
            fromTableId,
            toTable: updatedTo,
          });
          if (!res.ok) {
            notify(res.error, "error");
            return false;
          }
        }

        const nextTables = tables.map((t) => {
          if (t.id === fromTableId) return updatedFrom;
          if (t.id === toTableId) return updatedTo;
          return t;
        });
        const nextOrders = orders.map((o) =>
          o.id === orderId ? { ...o, table_id: toTableId, updated_at: new Date().toISOString() } : o,
        );

        setTables(nextTables);
        setOrders(nextOrders);
        if (isDemoMode) {
          writeDemoStore({ tables: nextTables, orders: nextOrders });
        }
        notify(`Shifted active bill from ${fromTable.table_name} to ${toTable.table_name}.`);
        return true;
      } finally {
        setIsBusy(false);
      }
    },
    [tables, orders, isDemoMode, notify],
  );

  const markPosTableBilled = useCallback(
    async (orderId: string, orderOverride?: Order): Promise<Order | null> => {
      const targetOrder = orderOverride ?? orders.find((o) => o.id === orderId);
      if (!targetOrder) return null;

      const linkedTable = targetOrder.table_id
        ? tables.find((t) => t.id === targetOrder.table_id) ?? null
        : null;

      if (linkedTable && linkedTable.status !== "billed") {
        const billedTable: RestaurantTable = {
          ...linkedTable,
          status: "billed",
          current_order_id: linkedTable.current_order_id ?? targetOrder.id,
          occupied_since: linkedTable.occupied_since ?? targetOrder.created_at,
        };
        const nextTables = tables.map((t) => (t.id === billedTable.id ? billedTable : t));
        setTables(nextTables);
        if (isDemoMode) {
          writeDemoStore({ tables: nextTables });
        } else {
          const res = await upsertPosOrderAndTableAction({
            order: targetOrder,
            table: billedTable,
          });
          if (!res.ok) {
            setTables(tables);
            notify(res.error, "error");
            return null;
          }
        }
      }
      return targetOrder;
    },
    [orders, tables, isDemoMode, notify],
  );

  const settlePosOrder = useCallback(
    async (input: {
      orderId: string;
      paymentMethod: PaymentMethod;
      paymentBreakdown: PaymentBreakdown;
    }): Promise<Order | null> => {
      const targetOrder = orders.find((o) => o.id === input.orderId);
      if (!targetOrder) return null;

      const nowIso = new Date().toISOString();
      const settledOrder: Order = {
        ...targetOrder,
        payment_status: "paid",
        payment_method: input.paymentMethod,
        payment_breakdown: input.paymentBreakdown,
        order_status: "completed",
        updated_at: nowIso,
      };

      setIsBusy(true);
      try {
        if (!isDemoMode) {
          const res = await settlePosOrderAction({
            orderId: settledOrder.id,
            tableId: settledOrder.table_id,
            paymentMethod: input.paymentMethod,
            paymentBreakdown: input.paymentBreakdown,
          });
          if (!res.ok) {
            notify(res.error, "error");
            return null;
          }
        }

        const nextOrders = orders.map((o) => (o.id === settledOrder.id ? settledOrder : o));
        const nextTables = settledOrder.table_id
          ? tables.map((t) =>
              t.id === settledOrder.table_id
                ? {
                    ...t,
                    status: "available" as const,
                    current_order_id: null,
                    occupied_since: null,
                  }
                : t,
            )
          : tables;

        setOrders(nextOrders);
        setTables(nextTables);
        if (isDemoMode) {
          writeDemoStore({ orders: nextOrders, tables: nextTables });
        }

        notify(
          `Bill ${settledOrder.order_number} settled (${input.paymentMethod.toUpperCase()}) • ₹${settledOrder.grand_total}.`,
        );
        return settledOrder;
      } finally {
        setIsBusy(false);
      }
    },
    [orders, tables, isDemoMode, notify],
  );

  const dispatchOnlineOrder = useCallback(
    async (input: {
      orderId: string;
      orderStatus: OrderStatus;
      rapidoTrackingUrl?: string | null;
      riderPhone?: string | null;
    }): Promise<boolean> => {
      const target = orders.find((o) => o.id === input.orderId);
      if (!target) return false;

      const cleanUrl =
        input.rapidoTrackingUrl !== undefined
          ? input.rapidoTrackingUrl?.trim() || null
          : target.rapido_tracking_url;
      const cleanPhone =
        input.riderPhone !== undefined
          ? input.riderPhone?.trim() || null
          : target.rider_phone;

      const updated: Order = {
        ...target,
        order_status: input.orderStatus,
        rapido_tracking_url: cleanUrl,
        rider_phone: cleanPhone,
        updated_at: new Date().toISOString(),
      };

      const nextOrders = orders.map((o) => (o.id === updated.id ? updated : o));
      setOrders(nextOrders);

      setIsBusy(true);
      try {
        if (isDemoMode) {
          writeDemoStore({ orders: nextOrders });
        } else {
          const res = await updateOnlineOrderDispatchAction({
            orderId: updated.id,
            orderStatus: input.orderStatus,
            rapidoTrackingUrl: cleanUrl,
            riderPhone: cleanPhone,
          });
          if (!res.ok) {
            setOrders(orders);
            notify(res.error, "error");
            return false;
          }
        }

        const label =
          input.orderStatus === "out_for_delivery"
            ? "Out for Delivery"
            : input.orderStatus === "completed"
              ? "Delivered"
              : input.orderStatus === "cancelled"
                ? "Cancelled"
                : "Updated";
        notify(`${updated.order_number} marked ${label}.`);
        return true;
      } finally {
        setIsBusy(false);
      }
    },
    [orders, isDemoMode, notify],
  );

  const resetDemoData = useCallback(() => {
    clearDemoStore();
    setSettings(initial.settings);
    setMenuItems(initial.menuItems);
    setCoupons(initial.coupons);
    setTables(initial.tables);
    setOrders(initial.orders);
    setReservations(initial.reservations);
    setGallery(initial.gallery);
    setReviews(initial.reviews);
    notify("Demo Preview store & POS floor reset to seeded state.");
  }, [initial, notify]);

  const value = useMemo<AdminContextValue>(
    () => ({
      settings,
      menuItems,
      coupons,
      tables,
      orders,
      reservations,
      gallery,
      reviews,
      isDemoMode,
      isBusy,
      isRefreshing,
      lastSyncedAt,
      realtimeConnected,
      chimeMuted,
      setChimeMuted,
      playOrderChime,
      refreshAdminData,
      toast,
      dismissToast: () => setToast(null),
      saveSettings,
      toggleOnlineOrders,
      upsertCoupon,
      toggleCouponFlag,
      removeCoupon,
      upsertMenuItem,
      toggleDishAvailability,
      toggleDishBestseller,
      removeMenuItem,
      setReservationStatus,
      addGalleryPhoto,
      removeGalleryPhoto,
      setReviewApproval,
      removeReview,
      upsertTable,
      removeTable,
      firePosKot,
      applyPosOrderDiscount,
      updatePosOrderGuest,
      adjustFiredPosLine,
      shiftPosTable,
      markPosTableBilled,
      settlePosOrder,
      dispatchOnlineOrder,
      resetDemoData,
    }),
    [
      settings,
      menuItems,
      coupons,
      tables,
      orders,
      reservations,
      gallery,
      reviews,
      isDemoMode,
      isBusy,
      isRefreshing,
      lastSyncedAt,
      realtimeConnected,
      chimeMuted,
      setChimeMuted,
      playOrderChime,
      refreshAdminData,
      toast,
      saveSettings,
      toggleOnlineOrders,
      upsertCoupon,
      toggleCouponFlag,
      removeCoupon,
      upsertMenuItem,
      toggleDishAvailability,
      toggleDishBestseller,
      removeMenuItem,
      setReservationStatus,
      addGalleryPhoto,
      removeGalleryPhoto,
      setReviewApproval,
      removeReview,
      upsertTable,
      removeTable,
      firePosKot,
      applyPosOrderDiscount,
      updatePosOrderGuest,
      adjustFiredPosLine,
      shiftPosTable,
      markPosTableBilled,
      settlePosOrder,
      dispatchOnlineOrder,
      resetDemoData,
    ],
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within <AdminProvider>");
  return ctx;
}
