"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bike,
  CalendarClock,
  Check,
  Clock,
  FileSpreadsheet,
  PauseCircle,
  PlayCircle,
  ReceiptText,
  Star,
  Tag,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import { getStoreStatus, STORE_TIMEZONE } from "@/lib/storeStatus";
import { cn, formatDate, formatINR } from "@/lib/format";
import { formatTime12h } from "@/lib/storeStatus";

export default function AdminOverviewClient() {
  const {
    settings,
    menuItems,
    coupons,
    tables,
    orders,
    reservations,
    gallery,
    reviews,
    toggleOnlineOrders,
    setReservationStatus,
    setReviewApproval,
  } = useAdmin();

  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const status = getStoreStatus(settings, now);
  const istClock = new Intl.DateTimeFormat("en-IN", {
    timeZone: STORE_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(now);

  const inStockCount = menuItems.filter((m) => m.is_available).length;
  const soldOutCount = menuItems.length - inStockCount;
  const activeCoupons = coupons.filter((c) => c.is_active);
  const pendingReservations = reservations.filter((r) => r.status === "pending");
  const pendingReviews = reviews.filter((r) => !r.is_approved);
  const approvedReviews = reviews.filter((r) => r.is_approved);
  const activeTablesCount = tables.filter((t) => t.status !== "available").length;
  const paidOrders = orders.filter(
    (o) => o.payment_status === "paid" && o.order_status !== "cancelled",
  );
  const unifiedRevenue = paidOrders.reduce((sum, o) => sum + o.grand_total, 0);
  const activeOnlineQueueCount = orders.filter(
    (o) =>
      (o.order_type === "online_delivery" || o.order_type === "takeaway") &&
      (o.order_status === "preparing" || o.order_status === "out_for_delivery"),
  ).length;
  const avgRating =
    approvedReviews.length > 0
      ? (
          approvedReviews.reduce((s, r) => s + r.rating, 0) / approvedReviews.length
        ).toFixed(1)
      : "5.0";

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow eyebrow-rule">Executive Overview</p>
          <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
            Dilsukhnagar <span className="italic font-normal">Command Desk</span>
          </h1>
        </div>
        <p className="inline-flex items-center gap-2 border border-line bg-card px-3.5 py-2 text-xs font-medium text-muted">
          <Clock className="h-3.5 w-3.5 text-brass" strokeWidth={1.75} aria-hidden="true" />
          <span>IST: {istClock}</span>
        </p>
      </div>

      {/* ================================================================ */}
      {/* 1. Live IST Split-Shift Status Banner + Emergency Pause Switch   */}
      {/* ================================================================ */}
      <section className="border border-line bg-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={cn(
                  "inline-flex items-center gap-2 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]",
                  status.state === "open"
                    ? "bg-emerald-950/[0.08] text-emerald-900"
                    : status.state === "closing_soon" || status.state === "break"
                      ? "bg-amber-500/15 text-amber-900"
                      : "bg-red-950/[0.08] text-red-900",
                )}
              >
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    status.state === "open"
                      ? "bg-emerald-600"
                      : status.state === "closing_soon" || status.state === "break"
                        ? "bg-amber-600"
                        : "bg-red-700",
                  )}
                  aria-hidden="true"
                />
                {status.statusLabel}
              </span>
              <span className="text-xs text-subtle">
                Auto cut-off: {settings.order_cutoff_mins} mins before each shift ends
              </span>
            </div>

            <div className="grid gap-4 pt-1 sm:grid-cols-2 sm:gap-8">
              <div className="border-l-2 border-brass/50 pl-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                  Lunch Shift
                </p>
                <p className="mt-0.5 font-serif text-xl font-medium text-ink">
                  {status.lunchWindowLabel}
                </p>
                <p className="text-xs text-muted">
                  Online cut-off at <span className="font-medium text-ink">{status.lunchCutoffLabel}</span>
                </p>
              </div>
              <div className="border-l-2 border-brass/50 pl-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                  Dinner Shift
                </p>
                <p className="mt-0.5 font-serif text-xl font-medium text-ink">
                  {status.dinnerWindowLabel}
                </p>
                <p className="text-xs text-muted">
                  Online cut-off at{" "}
                  <span className="font-medium text-ink">{status.dinnerCutoffLabel}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Emergency Pause Online Orders Master Toggle */}
          <div className="flex flex-col items-start gap-2 border-t border-line pt-5 lg:items-end lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
              Master Online Switch
            </p>
            <button
              type="button"
              onClick={() => toggleOnlineOrders(!settings.is_online_open)}
              className={cn(
                "btn h-11 px-5",
                settings.is_online_open
                  ? "border-red-900/30 bg-red-950/[0.05] text-red-900 hover:bg-red-900 hover:text-white"
                  : "btn-brass",
              )}
            >
              {settings.is_online_open ? (
                <>
                  <PauseCircle className="h-4 w-4" aria-hidden="true" />
                  Pause Online Orders
                </>
              ) : (
                <>
                  <PlayCircle className="h-4 w-4" aria-hidden="true" />
                  Resume Online Orders
                </>
              )}
            </button>
            <p className="text-[11px] text-subtle">
              {settings.is_online_open
                ? "Following automatic IST Lunch & Dinner shift schedule."
                : "Emergency override active — online checkout disabled."}
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 1B. Unrestricted 24/7 Dine-In POS, Dispatch & GST Reports Strip  */}
      {/* ================================================================ */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-4 border border-brass/35 bg-brass-tint p-6 sm:flex-row sm:items-center lg:col-span-7">
          <div className="flex items-start gap-3.5">
            <ReceiptText className="mt-1 h-5 w-5 shrink-0 text-brass" strokeWidth={1.75} />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                In-Restaurant Terminal &bull; Always Operational
              </p>
              <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
                Dine-In Floor POS &amp; 80mm Billing
              </h2>
              <p className="mt-1 text-xs text-muted">
                <strong>
                  {activeTablesCount} of {tables.length}
                </strong>{" "}
                floor tables active &middot;{" "}
                <strong className="text-ink">{activeOnlineQueueCount}</strong> live online/takeaway
                orders
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/pos" className="btn btn-primary h-10 px-4 text-[11px]">
              Open POS
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link href="/admin/online-orders" className="btn btn-outline h-10 bg-card px-4 text-[11px]">
              <Bike className="h-3.5 w-3.5 text-brass" />
              Dispatch
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 border border-line bg-card p-6 sm:flex-row sm:items-center lg:col-span-5">
          <div className="flex items-start gap-3.5">
            <FileSpreadsheet className="mt-1 h-5 w-5 shrink-0 text-brass" strokeWidth={1.75} />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                Unified Paid Revenue
              </p>
              <p className="mt-1 font-serif text-3xl font-medium tabular-nums text-ink">
                {formatINR(unifiedRevenue)}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Across {paidOrders.length} paid Dine-In, Delivery &amp; Takeaway orders
              </p>
            </div>
          </div>
          <Link href="/admin/reports" className="btn btn-outline h-10 shrink-0 px-4 text-[11px]">
            GST Reports
          </Link>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. KPI Summary Grid                                              */}
      {/* ================================================================ */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between border border-line bg-card p-6">
          <div>
            <div className="flex items-center justify-between text-subtle">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">
                Menu Catalog
              </span>
              <UtensilsCrossed className="h-4 w-4 text-brass" strokeWidth={1.75} />
            </div>
            <p className="mt-3 font-serif text-4xl font-medium tabular-nums text-ink">
              {menuItems.length}
            </p>
            <p className="mt-1 text-xs text-muted">
              {inStockCount} in stock &middot;{" "}
              <span className={cn(soldOutCount > 0 && "font-semibold text-red-800")}>
                {soldOutCount} sold out
              </span>
            </p>
          </div>
          <Link
            href="/admin/menu"
            className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass"
          >
            <span className="link-underline">Manage Dishes &amp; Portions</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="flex flex-col justify-between border border-line bg-card p-6">
          <div>
            <div className="flex items-center justify-between text-subtle">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">
                Active Promos
              </span>
              <Tag className="h-4 w-4 text-brass" strokeWidth={1.75} />
            </div>
            <p className="mt-3 font-serif text-4xl font-medium tabular-nums text-ink">
              {activeCoupons.length}
            </p>
            <p className="mt-1 text-xs text-muted">
              {activeCoupons.filter((c) => c.show_in_cart).length} visible as cart chips
            </p>
          </div>
          <Link
            href="/admin/coupons"
            className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass"
          >
            <span className="link-underline">Manage Promo Codes</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="flex flex-col justify-between border border-line bg-card p-6">
          <div>
            <div className="flex items-center justify-between text-subtle">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">
                Free Delivery Bar
              </span>
              <Truck className="h-4 w-4 text-brass" strokeWidth={1.75} />
            </div>
            <p className="mt-3 font-serif text-4xl font-medium tabular-nums text-ink">
              {formatINR(settings.free_delivery_above)}
            </p>
            <p className="mt-1 text-xs text-muted">
              Radius: {settings.max_delivery_radius_km} km &middot; Packaging{" "}
              {formatINR(settings.packaging_fee)}
            </p>
          </div>
          <Link
            href="/admin/settings"
            className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass"
          >
            <span className="link-underline">Edit Delivery &amp; Shifts</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="flex flex-col justify-between border border-line bg-card p-6">
          <div>
            <div className="flex items-center justify-between text-subtle">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em]">
                Bookings &amp; Reviews
              </span>
              <Star className="h-4 w-4 text-brass" strokeWidth={1.75} />
            </div>
            <p className="mt-3 font-serif text-4xl font-medium tabular-nums text-ink">
              {pendingReservations.length + pendingReviews.length}
            </p>
            <p className="mt-1 text-xs text-muted">
              {pendingReservations.length} pending bookings &middot; {avgRating}&#9733; avg (
              {gallery.length} photos)
            </p>
          </div>
          <Link
            href="/admin/operations"
            className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass"
          >
            <span className="link-underline">Open Operations Desk</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 3. Live Action Queues: Pending Reservations & Review Moderation  */}
      {/* ================================================================ */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Pending Table Bookings */}
        <div className="border border-line bg-card p-6">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-brass" strokeWidth={1.75} />
              <h2 className="font-serif text-2xl font-medium text-ink">
                Pending Table Requests ({pendingReservations.length})
              </h2>
            </div>
            <Link
              href="/admin/operations"
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brass underline"
            >
              View All
            </Link>
          </div>

          {pendingReservations.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              All table reservations have been processed.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {pendingReservations.slice(0, 4).map((res) => (
                <li key={res.id} className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {res.customer_name}{" "}
                      <span className="text-xs font-normal text-muted">
                        ({res.guests} guests &middot; {res.seating_zone})
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatDate(`${res.reservation_date}T12:00:00+05:30`)} at{" "}
                      {formatTime12h(res.time_slot)} &middot; {res.phone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReservationStatus(res.id, "confirmed")}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-emerald-700/40 bg-emerald-950/[0.06] px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-900 hover:bg-emerald-700 hover:text-white"
                  >
                    <Check className="h-3 w-3" />
                    Confirm
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Pending Guest Reviews */}
        <div className="border border-line bg-card p-6">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-brass" strokeWidth={1.75} />
              <h2 className="font-serif text-2xl font-medium text-ink">
                Reviews Awaiting Moderation ({pendingReviews.length})
              </h2>
            </div>
            <Link
              href="/admin/operations"
              className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brass underline"
            >
              View All
            </Link>
          </div>

          {pendingReviews.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              No guest reviews awaiting moderation.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {pendingReviews.slice(0, 4).map((rev) => (
                <li key={rev.id} className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink">
                      {rev.customer_name}{" "}
                      <span className="ml-1 text-xs font-semibold text-brass">
                        {rev.rating} / 5 &#9733;
                      </span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReviewApproval(rev.id, true)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-ink bg-ink px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-cream hover:bg-brass hover:border-brass"
                  >
                    Approve
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
