"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Coupon, Settings } from "@/types/database";
import { getStoreStatus, type StoreStatus } from "@/lib/storeStatus";
import { readDemoStore, subscribeDemoStore } from "@/lib/demoStore";
import { isSupabaseConfigured } from "@/lib/supabase/config";

interface SettingsContextValue {
  settings: Settings;
  coupons: Coupon[];
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({
  settings: initialSettings,
  coupons: initialCoupons,
  children,
}: {
  settings: Settings;
  coupons: Coupon[];
  children: ReactNode;
}) {
  const [demoSettings, setDemoSettings] = useState<Settings | null>(null);
  const [demoCoupons, setDemoCoupons] = useState<Coupon[] | null>(null);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    const sync = () => {
      const overrides = readDemoStore();
      setDemoSettings(overrides.settings ?? null);
      setDemoCoupons(overrides.coupons ?? null);
    };
    sync();
    return subscribeDemoStore(sync);
  }, []);

  const value = useMemo<SettingsContextValue>(() => {
    const activeCoupons = (demoCoupons ?? initialCoupons).filter((c) => c.is_active);
    return {
      settings: demoSettings ?? initialSettings,
      coupons: activeCoupons,
    };
  }, [demoSettings, initialSettings, demoCoupons, initialCoupons]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within <SettingsProvider>");
  return ctx.settings;
}

export function useActiveCoupons(): Coupon[] {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useActiveCoupons must be used within <SettingsProvider>");
  return ctx.coupons;
}

const REFRESH_MS = 30_000;

/**
 * Live IST split-shift store status. Returns `null` during SSR / first paint
 * so server and client markup match, then re-evaluates every 30s and whenever
 * settings change.
 */
export function useStoreStatus(): StoreStatus | null {
  const settings = useSettings();
  const [status, setStatus] = useState<StoreStatus | null>(null);

  useEffect(() => {
    const update = () => setStatus(getStoreStatus(settings));
    update();
    const timer = window.setInterval(update, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [settings]);

  return status;
}
