"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bike,
  CalendarCheck2,
  CheckCircle2,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  UtensilsCrossed,
  X,
  AlertCircle,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { getStoreStatus } from "@/lib/storeStatus";
import { cn } from "@/lib/format";
import { signOutAdminAction } from "@/app/login/actions";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isSigningOut, startSignOut] = useTransition();

  const {
    settings,
    menuItems,
    coupons,
    tables,
    orders,
    reservations,
    reviews,
    isDemoMode,
    isRefreshing,
    lastSyncedAt,
    realtimeConnected,
    refreshAdminData,
    toast,
    dismissToast,
    resetDemoData,
  } = useAdmin();

  const lastSyncLabel = lastSyncedAt
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(lastSyncedAt))
    : "—";

  const soldOutCount = menuItems.filter((m) => !m.is_available).length;
  const activeCouponsCount = coupons.filter((c) => c.is_active).length;
  const activePosTablesCount = tables.filter((t) => t.status !== "available").length;
  const activeOnlineOrdersCount = orders.filter(
    (o) =>
      (o.order_type === "online_delivery" || o.order_type === "takeaway") &&
      (o.order_status === "preparing" || o.order_status === "out_for_delivery"),
  ).length;
  const pendingOpsCount =
    reservations.filter((r) => r.status === "pending").length +
    reviews.filter((r) => !r.is_approved).length;

  const liveStatus = getStoreStatus(settings);

  const navItems = [
    {
      href: "/admin",
      label: "Overview",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      href: "/admin/pos",
      label: "Dine-In POS",
      icon: ReceiptText,
      badge: activePosTablesCount > 0 ? `${activePosTablesCount} live` : "24/7",
    },
    {
      href: "/admin/online-orders",
      label: "Online & Rapido",
      icon: Bike,
      badge: activeOnlineOrdersCount > 0 ? `${activeOnlineOrdersCount} live` : null,
    },
    {
      href: "/admin/reports",
      label: "Sales & GST Reports",
      icon: FileSpreadsheet,
      badge: null,
    },
    {
      href: "/admin/settings",
      label: "Store & Delivery",
      icon: SlidersHorizontal,
      badge: null,
    },
    {
      href: "/admin/coupons",
      label: "Coupons Manager",
      icon: Tag,
      badge: `${activeCouponsCount}`,
    },
    {
      href: "/admin/menu",
      label: "Menu & Portions",
      icon: UtensilsCrossed,
      badge: soldOutCount > 0 ? `${soldOutCount} out` : `${menuItems.length}`,
    },
    {
      href: "/admin/operations",
      label: "Bookings, Gallery & Reviews",
      icon: CalendarCheck2,
      badge: pendingOpsCount > 0 ? `${pendingOpsCount} new` : null,
    },
  ] as const;

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const handleSignOut = () => {
    startSignOut(async () => {
      await signOutAdminAction();
      router.replace("/login");
      router.refresh();
    });
  };

  return (
    <div className="min-h-screen bg-cream text-ink lg:grid lg:grid-cols-[272px_1fr]">
      {/* ================================================================ */}
      {/* Desktop Sidebar                                                  */}
      {/* ================================================================ */}
      <aside className="hidden border-r border-line bg-card lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="border-b border-line px-6 py-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-brass">
              Operations Console
            </p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {settings.restaurant_name}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">Dilsukhnagar &middot; SBT 1989</p>
          </div>

          <nav aria-label="Admin navigation" className="p-4">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className={cn(
                        "flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-ink text-cream"
                          : "text-muted hover:bg-sand/70 hover:text-ink",
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={cn(
                            "px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                            active
                              ? "bg-brass text-white"
                              : "border border-line bg-cream text-muted",
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="space-y-2 border-t border-line p-4">
          {isDemoMode && (
            <div className="mb-2 border border-brass/30 bg-brass-tint p-3 text-[11px] leading-relaxed text-ink">
              <p className="font-semibold text-brass">Demo Preview Mode</p>
              <p className="mt-0.5 text-muted">
                Changes sync live with the storefront in this browser.
              </p>
              <button
                type="button"
                onClick={resetDemoData}
                className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink underline hover:text-brass"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset Demo Edits
              </button>
            </div>
          )}

          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-10 w-full items-center justify-between border border-line px-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition-colors hover:border-ink"
          >
            <span>Open Storefront</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
          </Link>

          <button
            type="button"
            disabled={isSigningOut}
            onClick={handleSignOut}
            className="flex h-10 w-full items-center justify-between border border-line px-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted transition-colors hover:border-ink hover:text-ink"
          >
            <span>{isSigningOut ? "Signing Out..." : "Sign Out"}</span>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* ================================================================ */}
      {/* Main Content Area                                                */}
      {/* ================================================================ */}
      <div className="flex min-w-0 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-cream/95 px-5 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center border border-line bg-card text-ink lg:hidden"
              aria-label="Toggle admin menu"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <MenuIcon className="h-4 w-4" />}
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
                {navItems.find((n) => isActive(n.href))?.label ?? "Console"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Live Realtime / Polling Sync Badge + Manual Refresh */}
            <div className="inline-flex items-center border border-line bg-card">
              <span
                title={
                  isDemoMode
                    ? `Demo Live Sync • Updated ${lastSyncLabel}`
                    : realtimeConnected
                      ? `Supabase Realtime + 10s sync active • Updated ${lastSyncLabel}`
                      : `Auto-sync every 10s • Updated ${lastSyncLabel}`
                }
                className="inline-flex items-center gap-2 px-2.5 py-1 text-xs font-medium text-ink"
              >
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
                </span>
                <span className="font-semibold text-emerald-900">Live</span>
                <span className="hidden text-[11px] text-muted sm:inline tabular-nums">
                  {lastSyncLabel}
                </span>
              </span>
              <button
                type="button"
                onClick={() => void refreshAdminData()}
                disabled={isRefreshing}
                aria-label="Refresh admin orders and data now"
                title="Refresh orders & bookings now"
                className="inline-flex h-7 w-8 items-center justify-center border-l border-line text-muted transition-colors hover:bg-cream hover:text-ink disabled:opacity-60"
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin text-brass")}
                  aria-hidden="true"
                />
              </button>
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-2 border px-3 py-1 text-xs font-medium",
                liveStatus.isAcceptingOnlineOrders
                  ? "border-emerald-700/30 bg-emerald-950/[0.05] text-emerald-900"
                  : "border-line bg-card text-muted",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  liveStatus.isAcceptingOnlineOrders
                    ? "bg-emerald-600"
                    : liveStatus.state === "break"
                      ? "bg-amber-600"
                      : "bg-red-700/70",
                )}
                aria-hidden="true"
              />
              <span>{liveStatus.statusLabel}</span>
            </span>
          </div>
        </header>

        {/* Mobile Nav Sheet */}
        {mobileNavOpen && (
          <div className="border-b border-line bg-card p-4 lg:hidden">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className={cn(
                        "flex items-center justify-between px-3.5 py-2.5 text-sm font-medium",
                        active ? "bg-ink text-cream" : "text-muted hover:text-ink",
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="text-xs font-semibold">{item.badge}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3">
              <Link
                href="/"
                target="_blank"
                className="btn btn-outline h-9 px-3 text-[11px]"
              >
                Storefront
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="btn btn-primary h-9 px-3 text-[11px]"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Toast notification */}
        {toast && (
          <div
            role="status"
            className={cn(
              "fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-3 border px-4 py-3 text-xs font-medium shadow-sm",
              toast.tone === "error"
                ? "border-red-900/40 bg-card text-red-900"
                : "border-ink bg-ink text-cream",
            )}
          >
            {toast.tone === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E3B988]" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={dismissToast}
              className="ml-2 opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 p-5 sm:p-8 lg:p-10">{children}</main>
      </div>
    </div>
  );
}
