"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  Check,
  ChefHat,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Store,
  XCircle,
} from "lucide-react";
import type { Order, OrderStatus, SafeTrackedOrder } from "@/types/database";
import { useSettings } from "@/context/SettingsContext";
import { readDemoStore, subscribeDemoStore } from "@/lib/demoStore";
import { mockOrders } from "@/lib/mockData";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatISTReceiptDateTime } from "@/lib/posMath";
import { cn, formatINR, formatINRPrecise, telHref } from "@/lib/format";
import VegMark from "@/components/ui/VegMark";

const STEPS = [
  {
    key: "confirmed",
    title: "Order Confirmed (Paid)",
    subtitle: "Prepaid via Razorpay & accepted by kitchen",
    icon: ShieldCheck,
  },
  {
    key: "preparing",
    title: "Preparing",
    subtitle: "Freshly cooked on the dum handi & wok pass",
    icon: ChefHat,
  },
  {
    key: "out_for_delivery",
    title: "Out for Delivery",
    subtitle: "Handed to delivery partner for doorstep drop",
    icon: Bike,
  },
  {
    key: "completed",
    title: "Delivered",
    subtitle: "Completed — enjoy your meal",
    icon: CheckCircle2,
  },
] as const;

function resolveStepIndex(status: OrderStatus): number {
  if (status === "running") return 0;
  if (status === "preparing") return 1;
  if (status === "out_for_delivery") return 2;
  if (status === "completed") return 3;
  return -1;
}

function toSafeTrackedOrder(o: Order): SafeTrackedOrder {
  return {
    id: o.id,
    order_number: o.order_number,
    order_type: o.order_type,
    customer_name: o.customer_name,
    delivery_address: o.delivery_address,
    delivery_landmark: o.delivery_landmark ?? null,
    distance_km: o.distance_km,
    items: o.items,
    subtotal: o.subtotal,
    cgst: o.cgst,
    sgst: o.sgst,
    delivery_fee: o.delivery_fee,
    packaging_fee: o.packaging_fee,
    discount: o.discount,
    grand_total: o.grand_total,
    payment_status: o.payment_status,
    order_status: o.order_status,
    rapido_tracking_url: o.rapido_tracking_url,
    rider_phone: o.rider_phone,
    created_at: o.created_at,
    updated_at: o.updated_at,
  };
}

function findDemoOrders(query: string): SafeTrackedOrder[] {
  const clean = query.trim();
  if (!clean) return [];
  const upper = clean.toUpperCase();

  const allOrders = readDemoStore().orders ?? mockOrders;
  return allOrders
    .filter((o) => o.order_type !== "dine_in" && o.order_number.toUpperCase() === upper)
    .slice(0, 1)
    .map(toSafeTrackedOrder);
}

export default function OrderTracker() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const settings = useSettings();

  const initialQuery = searchParams.get("order") ?? searchParams.get("q") ?? "";
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [orders, setOrders] = useState<SafeTrackedOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(Boolean(initialQuery));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLookup = useCallback(async (q: string) => {
    const clean = q.trim();
    if (!clean) {
      setOrders([]);
      setSearched(false);
      return;
    }

    setErrorMsg(null);
    setSearched(true);

    if (!isSupabaseConfigured) {
      setOrders(findDemoOrders(clean));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/orders/track?order=${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        order?: SafeTrackedOrder | null;
        orders?: SafeTrackedOrder[];
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not look up order status.");
        setOrders([]);
        return;
      }
      setOrders(data.orders ?? (data.order ? [data.order] : []));
    } catch {
      setErrorMsg("Network error while fetching order status.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-load from ?order= query parameter
  useEffect(() => {
    const paramOrder = searchParams.get("order") ?? searchParams.get("q") ?? "";
    if (paramOrder) {
      setQueryInput(paramOrder);
      setActiveQuery(paramOrder);
      performLookup(paramOrder);
    }
  }, [searchParams, performLookup]);

  // Live sync in Demo Mode + 15s background polling for active orders
  useEffect(() => {
    if (!activeQuery) return;
    if (!isSupabaseConfigured) {
      return subscribeDemoStore(() => {
        setOrders(findDemoOrders(activeQuery));
      });
    }
    const timer = window.setInterval(() => {
      performLookup(activeQuery);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [activeQuery, performLookup]);

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clean = queryInput.trim();
    if (!clean) return;
    setActiveQuery(clean);
    router.replace(`/track-order?order=${encodeURIComponent(clean)}`, { scroll: false });
    performLookup(clean);
  };

  return (
    <div className="space-y-10">
      {/* ================================================================ */}
      {/* Lookup Bar                                                       */}
      {/* ================================================================ */}
      <form
        onSubmit={handleSearchSubmit}
        className="mx-auto max-w-3xl border border-line bg-card p-6 sm:p-8"
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
          Order Number Lookup
        </p>
        <h2 className="mt-1 font-serif text-2xl font-medium text-ink sm:text-3xl">
          Check Live Kitchen &amp; Rider Progress
        </h2>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              strokeWidth={1.75}
            />
            <label htmlFor="track-query" className="sr-only">
              Order number
            </label>
            <input
              id="track-query"
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="e.g. PK261213-1004"
              className="field pl-10"
            />
          </div>
          <button type="submit" disabled={loading} className="btn btn-primary shrink-0">
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              "Track Order"
            )}
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Demo sample active delivery:</span>
            <button
              type="button"
              onClick={() => {
                setQueryInput("PK261213-1004");
                setActiveQuery("PK261213-1004");
                router.replace("/track-order?order=PK261213-1004", { scroll: false });
                performLookup("PK261213-1004");
              }}
              className="border border-brass/40 bg-brass-tint px-2.5 py-1 font-mono text-[11px] font-semibold text-brass hover:border-brass"
            >
              PK261213-1004 (Out for Delivery)
            </button>
          </div>
        )}
      </form>

      {errorMsg && (
        <div
          className="mx-auto max-w-3xl border border-red-900/35 bg-red-950/[0.04] p-4 text-sm text-red-900"
          role="alert"
        >
          {errorMsg}
        </div>
      )}

      {/* ================================================================ */}
      {/* Empty / Not Found States                                         */}
      {/* ================================================================ */}
      {searched && !loading && orders.length === 0 && !errorMsg && (
        <div className="mx-auto max-w-3xl border border-line bg-card p-10 text-center">
          <p className="font-serif text-2xl text-ink">
            No online order found matching &ldquo;{activeQuery}&rdquo;
          </p>
          <p className="mt-2 text-sm text-muted">
            Double-check your <span className="font-mono">PK...</span> order reference from your
            checkout confirmation, or call our Dilsukhnagar desk on{" "}
            <a href={telHref(settings.phone)} className="font-medium text-ink underline">
              {settings.phone}
            </a>
            .
          </p>
        </div>
      )}

      {/* ================================================================ */}
      {/* Order Cards                                                      */}
      {/* ================================================================ */}
      {orders.map((order) => {
        const currentStep = resolveStepIndex(order.order_status);
        const isCancelled = order.order_status === "cancelled";
        const isTakeaway = order.order_type === "takeaway";

        return (
          <article
            key={order.id}
            className="mx-auto max-w-4xl border border-line bg-card"
          >
            {/* Header Strip */}
            <div className="flex flex-col justify-between gap-4 border-b border-line bg-ink px-6 py-5 text-cream sm:flex-row sm:items-center sm:px-8">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#E3B988]">
                  {isTakeaway ? "Self-Takeaway Order" : "Online Delivery Order"} &bull; Paid via
                  Razorpay
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  <h3 className="font-mono text-2xl font-bold tracking-wide text-cream">
                    {order.order_number}
                  </h3>
                  <span className="border border-cream/25 px-2.5 py-0.5 text-[11px] uppercase tracking-[0.14em] text-cream/85">
                    {order.customer_name}
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="inline-flex items-center gap-1.5 text-xs text-cream/70">
                  <Clock className="h-3.5 w-3.5 text-[#E3B988]" />
                  {formatISTReceiptDateTime(order.created_at)}
                </p>
                <p className="mt-1 font-serif text-2xl font-semibold tabular-nums text-[#E3B988]">
                  {formatINRPrecise(order.grand_total)}
                </p>
              </div>
            </div>

            <div className="space-y-8 p-6 sm:p-8">
              {/* 1. Cancelled Notice OR 4-Step Live Status Stepper */}
              {isCancelled ? (
                <div className="flex items-start gap-3 border border-red-900/35 bg-red-950/[0.04] p-4 text-sm text-red-950">
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-800" />
                  <div>
                    <p className="font-semibold">This order has been cancelled</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Any prepaid Razorpay amount is automatically refunded within 5–7 business
                      days. Contact {settings.phone} for immediate assistance.
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                    Live Progress
                  </p>

                  <ol className="mt-5 grid gap-4 sm:grid-cols-4">
                    {STEPS.map((step, idx) => {
                      const done = currentStep > idx || order.order_status === "completed";
                      const active = currentStep === idx && order.order_status !== "completed";
                      const Icon = step.icon;

                      const stepTitle =
                        isTakeaway && step.key === "out_for_delivery"
                          ? "Ready for Pickup"
                          : isTakeaway && step.key === "completed"
                            ? "Picked Up"
                            : step.title;

                      const stepSub =
                        isTakeaway && step.key === "out_for_delivery"
                          ? "Packed & waiting at Dilsukhnagar counter"
                          : step.subtitle;

                      return (
                        <li
                          key={step.key}
                          className={cn(
                            "relative border p-4 transition-colors",
                            done
                              ? "border-emerald-700/40 bg-emerald-950/[0.04]"
                              : active
                                ? "border-brass bg-brass-tint"
                                : "border-line bg-cream/40 opacity-60",
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={cn(
                                "inline-flex h-7 w-7 items-center justify-center border text-xs font-bold",
                                done
                                  ? "border-emerald-700 bg-emerald-700 text-white"
                                  : active
                                    ? "border-brass bg-brass text-white"
                                    : "border-line-strong bg-card text-subtle",
                              )}
                            >
                              {done ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                              ) : (
                                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                              )}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle">
                              Step 0{idx + 1}
                            </span>
                          </div>

                          <p className="mt-3 text-sm font-semibold text-ink">{stepTitle}</p>
                          <p className="mt-1 text-xs leading-relaxed text-muted">{stepSub}</p>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* 2. Highlighted Delivery Partner Card when out_for_delivery */}
              {order.order_status === "out_for_delivery" && order.order_type === "online_delivery" && (
                <div className="border border-brass/50 bg-brass-tint p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center bg-brass text-white">
                        <Bike className="h-5 w-5" strokeWidth={1.75} />
                      </span>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                          Delivery Partner Dispatched
                        </p>
                        <h4 className="mt-0.5 font-serif text-2xl font-medium text-ink">
                          Your order is on the way via Rapido
                        </h4>
                        <p className="mt-1 text-xs text-muted">
                          {order.delivery_address}
                          {order.distance_km !== null && ` (${order.distance_km.toFixed(1)} km)`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5 sm:shrink-0">
                      {order.rapido_tracking_url ? (
                        <a
                          href={order.rapido_tracking_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-brass h-10 px-4 text-[11px]"
                        >
                          Track Rider Live
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="border border-brass/40 bg-card px-3 py-2 text-xs font-medium text-muted">
                          Live link updating...
                        </span>
                      )}

                      {order.rider_phone && (
                        <a
                          href={telHref(order.rider_phone)}
                          className="btn btn-outline h-10 bg-card px-4 text-[11px]"
                        >
                          <Phone className="h-3.5 w-3.5 text-brass" />
                          Call Rider
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Delivery Address / Pickup Info + Itemized GST Summary */}
              <div className="grid gap-6 border-t border-line pt-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-5">
                  <div className="border border-line bg-cream/60 p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
                      {isTakeaway ? "Pickup Counter" : "Delivery Destination"}
                    </p>
                    <div className="mt-2 flex items-start gap-2.5 text-sm text-ink">
                      {isTakeaway ? (
                        <Store className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                      ) : (
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass" />
                      )}
                      <div>
                        <p className="font-medium">
                          {isTakeaway
                            ? `${settings.restaurant_name} — ${settings.address}`
                            : order.delivery_address}
                        </p>
                        {!isTakeaway && order.delivery_landmark && (
                          <p className="mt-1 text-xs text-muted">
                            Landmark: {order.delivery_landmark}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-muted">
                    Need help with this order? Call{" "}
                    <a href={telHref(settings.phone)} className="font-medium text-ink underline">
                      {settings.phone}
                    </a>
                    .
                  </div>
                </div>

                {/* Itemized GST Summary */}
                <div className="border border-line bg-cream/40 p-5 lg:col-span-7">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
                    Itemized GST Receipt
                  </p>

                  <ul className="mt-3 divide-y divide-line">
                    {order.items.map((item) => (
                      <li
                        key={item.line_id}
                        className="flex items-start justify-between gap-3 py-2.5 text-sm"
                      >
                        <div className="flex items-start gap-2">
                          {typeof item.is_veg === "boolean" && (
                            <VegMark isVeg={item.is_veg} size={13} className="mt-1" />
                          )}
                          <div>
                            <p className="font-medium text-ink">
                              {item.qty} &times; {item.name}
                              {item.variant_label !== "Standard" && (
                                <span className="ml-1.5 border border-brass/30 bg-brass-tint px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brass">
                                  {item.variant_label}
                                </span>
                              )}
                            </p>
                            {item.notes && (
                              <p className="text-xs italic text-muted">
                                Note: {item.notes}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums text-ink">
                          {formatINR(item.price * item.qty)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-xs text-muted">
                    <div className="flex justify-between">
                      <dt>Item Subtotal</dt>
                      <dd className="tabular-nums text-ink">
                        {formatINRPrecise(order.subtotal)}
                      </dd>
                    </div>
                    {order.discount > 0 && (
                      <div className="flex justify-between text-emerald-800">
                        <dt>Promo Discount</dt>
                        <dd className="font-semibold tabular-nums">
                          &minus;{formatINRPrecise(order.discount)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt>Delivery Charge</dt>
                      <dd className="tabular-nums">
                        {order.delivery_fee === 0 ? (
                          <span className="font-semibold text-emerald-800">FREE</span>
                        ) : (
                          formatINRPrecise(order.delivery_fee)
                        )}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>Packaging Charge</dt>
                      <dd className="tabular-nums">{formatINRPrecise(order.packaging_fee)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>CGST (2.5%) + SGST (2.5%)</dt>
                      <dd className="tabular-nums">
                        {formatINRPrecise(order.cgst + order.sgst)}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-line pt-2.5 text-sm font-semibold text-ink">
                      <dt>Total Paid (Razorpay)</dt>
                      <dd className="font-serif text-xl tabular-nums">
                        {formatINRPrecise(order.grand_total)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </article>
        );
      })}

      {/* Quick link back to Menu */}
      <div className="text-center">
        <Link
          href="/menu"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brass"
        >
          <span className="link-underline">Order Something Else</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
