"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  BellOff,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Navigation,
  Phone,
  Printer,
  Send,
  ShieldCheck,
  Store,
  Truck,
  XCircle,
} from "lucide-react";
import type { Order } from "@/types/database";
import { useAdmin } from "@/context/AdminContext";
import { formatElapsedDuration, formatISTReceiptDateTime } from "@/lib/posMath";
import { cn, formatINR, formatINRPrecise, telHref, whatsappHref } from "@/lib/format";
import VegMark from "@/components/ui/VegMark";
import ThermalBillModal from "@/components/pos/ThermalBillModal";

type DispatchTab = "active" | "out_for_delivery" | "completed" | "cancelled";

function OnlineOrderCard({
  order,
  nowMs,
  isBusy,
  restaurantName,
  kitchenLat,
  kitchenLng,
  onDispatch,
  onPrintSlip,
}: {
  order: Order;
  nowMs: number;
  isBusy: boolean;
  restaurantName: string;
  kitchenLat: number;
  kitchenLng: number;
  onDispatch: (input: {
    orderId: string;
    orderStatus: Order["order_status"];
    rapidoTrackingUrl?: string | null;
    riderPhone?: string | null;
  }) => Promise<boolean>;
  onPrintSlip: (order: Order) => void;
}) {
  const [trackingUrl, setTrackingUrl] = useState(order.rapido_tracking_url ?? "");
  const [riderPhone, setRiderPhone] = useState(order.rider_phone ?? "");
  const [riderWaInput, setRiderWaInput] = useState(order.rider_phone ?? "");
  const [riderWaError, setRiderWaError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"address" | "phone" | "pin" | "rapido" | null>(
    null,
  );
  const [rapidoReadyNote, setRapidoReadyNote] = useState(false);

  useEffect(() => {
    setTrackingUrl(order.rapido_tracking_url ?? "");
    setRiderPhone(order.rider_phone ?? "");
    if (order.rider_phone) {
      setRiderWaInput(order.rider_phone);
    }
  }, [order.rapido_tracking_url, order.rider_phone]);

  const isDelivery = order.order_type === "online_delivery";
  const hasPin =
    typeof order.delivery_lat === "number" && typeof order.delivery_lng === "number";
  const exactPinUrl =
    order.delivery_maps_url ||
    (hasPin
      ? `https://www.google.com/maps?q=${order.delivery_lat},${order.delivery_lng}`
      : order.delivery_address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`
        : null);
  const routeFromKitchenUrl = hasPin
    ? `https://www.google.com/maps/dir/?api=1&origin=${kitchenLat},${kitchenLng}&destination=${order.delivery_lat},${order.delivery_lng}`
    : null;

  const fullDropAddress = [
    order.delivery_address ?? "",
    order.delivery_landmark ? `Landmark: ${order.delivery_landmark}` : "",
  ]
    .filter(Boolean)
    .join(" • ");

  const copyText = async (
    text: string,
    key: "address" | "phone" | "pin" | "rapido",
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2200);
    } catch {
      // Clipboard blocked in non-HTTPS fallback ignored
    }
  };

  const handleCopyAndOpenRapido = async () => {
    const summaryLines = [
      `Order: ${order.order_number}`,
      order.delivery_address ? `Drop Address: ${order.delivery_address}` : "",
      order.delivery_landmark ? `Landmark: ${order.delivery_landmark}` : "",
      `Receiver Name: ${order.customer_name}`,
      `Receiver Phone: ${order.customer_phone}`,
      exactPinUrl ? `Google Maps Pin: ${exactPinUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    await copyText(summaryLines, "rapido");
    setRapidoReadyNote(true);
    window.open("https://www.rapido.bike/", "_blank", "noopener,noreferrer");
  };

  const handleSendPinToRiderWhatsApp = () => {
    const digits = riderWaInput.replace(/\D/g, "");
    const tenDigits = digits.length >= 10 ? digits.slice(-10) : "";
    if (tenDigits.length !== 10) {
      setRiderWaError("Enter a valid 10-digit rider mobile number.");
      return;
    }
    setRiderWaError(null);

    const riderMsg = [
      `*${restaurantName} — Delivery Pickup (${order.order_number})*`,
      `Customer: ${order.customer_name}`,
      `Customer Phone: ${order.customer_phone}`,
      order.delivery_address ? `Drop Address: ${order.delivery_address}` : "",
      order.delivery_landmark ? `Landmark: ${order.delivery_landmark}` : "",
      order.distance_km !== null ? `Distance: ${order.distance_km.toFixed(1)} km` : "",
      exactPinUrl ? `Exact Google Maps Pin: ${exactPinUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    window.open(
      `https://wa.me/91${tenDigits}?text=${encodeURIComponent(riderMsg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const whatsappTrackingMessage = [
    `Hello ${order.customer_name}, your prepaid order *${order.order_number}* from *${restaurantName}* is on the way!`,
    riderPhone.trim() ? `Rider Phone: ${riderPhone.trim()}` : "",
    trackingUrl.trim() ? `Track Rider Live: ${trackingUrl.trim()}` : "",
    "Thank you for ordering direct with us.",
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <article className="border border-line bg-card">
      {/* Card Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-line bg-cream/65 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-lg font-bold tracking-wide text-ink">
            {order.order_number}
          </span>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.14em]",
              isDelivery
                ? "border-brass/40 bg-brass-tint text-brass"
                : "border-ink/25 bg-card text-ink",
            )}
          >
            {isDelivery ? (
              <Bike className="h-3 w-3" />
            ) : (
              <Store className="h-3 w-3" />
            )}
            {isDelivery ? "Delivery" : "Takeaway"}
          </span>

          {order.payment_status === "paid" && (
            <span className="inline-flex items-center gap-1 border border-emerald-700/35 bg-emerald-950/[0.06] px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-emerald-900">
              <ShieldCheck className="h-3 w-3" />
              {order.payment_method === "razorpay"
                ? "Paid Razorpay"
                : `Paid ${order.payment_method.toUpperCase()}`}
            </span>
          )}

          {order.distance_km !== null && (
            <span className="border border-line bg-card px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted">
              {order.distance_km.toFixed(1)} km
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1 font-medium text-ink">
            <Clock className="h-3.5 w-3.5 text-brass" />
            {formatElapsedDuration(order.created_at, nowMs)} ago &middot;{" "}
            {formatISTReceiptDateTime(order.created_at)}
          </span>
          <span className="font-serif text-2xl font-semibold tabular-nums text-ink">
            {formatINRPrecise(order.grand_total)}
          </span>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-12">
        {/* Left: Customer & Rider / Rapido Dispatch Kit (5 cols) */}
        <div className="space-y-3.5 lg:col-span-5">
          <div className="border border-line bg-cream/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
                {isDelivery ? "Rider / Rapido Dispatch" : "Customer & Counter Pickup"}
              </p>
              {order.customer_phone && (
                <a
                  href={telHref(order.customer_phone)}
                  className="inline-flex items-center gap-1.5 border border-ink bg-card px-2.5 py-1 text-xs font-semibold tabular-nums text-ink hover:bg-ink hover:text-cream"
                >
                  <Phone className="h-3 w-3 text-brass" />
                  {order.customer_phone}
                </a>
              )}
            </div>

            <p className="mt-1.5 font-serif text-xl font-semibold text-ink">
              {order.customer_name}
            </p>

            {isDelivery ? (
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-start gap-2 leading-relaxed text-muted">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brass" />
                  <div className="space-y-1">
                    <p className="font-medium text-ink">{order.delivery_address}</p>
                    {order.delivery_landmark && (
                      <p className="text-muted">
                        <span className="font-semibold text-ink">Landmark:</span>{" "}
                        {order.delivery_landmark}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-subtle">
                      {order.distance_km !== null && (
                        <span>{order.distance_km.toFixed(1)} km from kitchen</span>
                      )}
                      {hasPin && (
                        <span>
                          Coords: {order.delivery_lat?.toFixed(5)},{" "}
                          {order.delivery_lng?.toFixed(5)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Map Links: Open Exact Pin + Route from Kitchen */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {exactPinUrl && (
                    <a
                      href={exactPinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 border border-line-strong bg-card px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink hover:border-ink"
                    >
                      <MapPin className="h-3 w-3 text-brass" />
                      Open Exact Pin
                      <ArrowUpRight className="h-3 w-3 text-brass" />
                    </a>
                  )}
                  {routeFromKitchenUrl && (
                    <a
                      href={routeFromKitchenUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 border border-line-strong bg-card px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink hover:border-ink"
                    >
                      <Navigation className="h-3 w-3 text-brass" />
                      Route from Kitchen
                      <ArrowUpRight className="h-3 w-3 text-brass" />
                    </a>
                  )}
                </div>

                {/* Quick 1-Click Copy Chips */}
                <div className="flex flex-wrap gap-1.5 border-t border-line pt-2.5">
                  <button
                    type="button"
                    onClick={() => void copyText(fullDropAddress, "address")}
                    className="inline-flex h-7 items-center gap-1 border border-line bg-card px-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted hover:border-ink hover:text-ink"
                  >
                    {copiedKey === "address" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 text-brass" />
                        Copy Address
                      </>
                    )}
                  </button>

                  {order.customer_phone && (
                    <button
                      type="button"
                      onClick={() => void copyText(order.customer_phone, "phone")}
                      className="inline-flex h-7 items-center gap-1 border border-line bg-card px-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted hover:border-ink hover:text-ink"
                    >
                      {copiedKey === "phone" ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-brass" />
                          Copy Phone
                        </>
                      )}
                    </button>
                  )}

                  {exactPinUrl && (
                    <button
                      type="button"
                      onClick={() => void copyText(exactPinUrl, "pin")}
                      className="inline-flex h-7 items-center gap-1 border border-line bg-card px-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted hover:border-ink hover:text-ink"
                    >
                      {copiedKey === "pin" ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-700" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-brass" />
                          Copy Pin Link
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Primary Rapido Copy & Open Action */}
                <div className="border-t border-line pt-2.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyAndOpenRapido()}
                    className="btn btn-brass h-9 w-full px-3 text-[11px]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedKey === "rapido"
                      ? "Copied! Opening Rapido..."
                      : "Copy Dispatch Details & Open Rapido"}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  {rapidoReadyNote && (
                    <p className="mt-1.5 text-[11px] font-medium text-emerald-900">
                      Dispatch details copied &mdash; ready to paste in Rapido Parcel.
                    </p>
                  )}
                </div>

                {/* Send Exact Pin to Rider (WhatsApp) Mini-Bar */}
                <div className="border-t border-line pt-2.5">
                  <label
                    htmlFor={`wa-rdr-${order.id}`}
                    className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle"
                  >
                    Send Exact Pin to Rider (WhatsApp)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id={`wa-rdr-${order.id}`}
                      type="tel"
                      value={riderWaInput}
                      onChange={(e) => {
                        setRiderWaInput(e.target.value);
                        if (riderWaError) setRiderWaError(null);
                      }}
                      placeholder="10-digit Rapido rider mobile"
                      className="h-8 flex-1 border border-line-strong bg-card px-2.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSendPinToRiderWhatsApp}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 border border-ink bg-ink px-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-cream hover:border-brass hover:bg-brass"
                    >
                      <Send className="h-3 w-3" />
                      Send
                    </button>
                  </div>
                  {riderWaError && (
                    <p className="mt-1 text-[11px] text-red-800">{riderWaError}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-muted">
                Self-Takeaway pickup from Dilsukhnagar counter.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onPrintSlip(order)}
            className="inline-flex h-9 items-center gap-1.5 border border-ink bg-card px-3 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink hover:bg-ink hover:text-cream"
          >
            <Printer className="h-3.5 w-3.5" />
            Print 80mm Slip
          </button>
        </div>

        {/* Middle: Itemized Dishes & Kitchen Notes (4 cols) */}
        <div className="border-t border-line pt-4 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
            Kitchen Items ({order.items.reduce((s, i) => s + i.qty, 0)})
          </p>
          <ul className="mt-2.5 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.line_id} className="py-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-1.5">
                    {typeof item.is_veg === "boolean" && (
                      <VegMark isVeg={item.is_veg} size={12} className="mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold text-ink">
                        {item.qty} &times; {item.name}
                        {item.variant_label !== "Standard" && (
                          <span className="ml-1.5 border border-brass/30 bg-brass-tint px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-brass">
                            {item.variant_label}
                          </span>
                        )}
                      </p>
                      {item.notes && (
                        <p className="mt-0.5 italic text-brass">Note: {item.notes}</p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-medium tabular-nums text-ink">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2 text-[11px] text-subtle">
            <span>Sub: {formatINR(order.subtotal)}</span>
            {order.discount > 0 && (
              <span className="text-emerald-800">Disc: &minus;{formatINR(order.discount)}</span>
            )}
            <span>Del: {order.delivery_fee === 0 ? "FREE" : formatINR(order.delivery_fee)}</span>
            <span>Pkg: {formatINR(order.packaging_fee)}</span>
            <span>GST: {formatINRPrecise(order.cgst + order.sgst)}</span>
          </div>
        </div>

        {/* Right: Rapido Dispatch Controls & Lifecycle Actions (3 cols) */}
        <div className="flex flex-col justify-between gap-3 border-t border-line pt-4 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          {order.order_status !== "completed" && order.order_status !== "cancelled" ? (
            <div className="space-y-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
                {isDelivery ? "Rapido Dispatch" : "Counter Pickup"}
              </p>

              {isDelivery && (
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor={`trk-${order.id}`}
                      className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle"
                    >
                      Rapido Tracking URL
                    </label>
                    <input
                      id={`trk-${order.id}`}
                      type="url"
                      value={trackingUrl}
                      onChange={(e) => setTrackingUrl(e.target.value)}
                      placeholder="https://rapido.bike/track/..."
                      className="field mt-1 h-9 text-xs"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`rdr-${order.id}`}
                      className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle"
                    >
                      Rider Mobile
                    </label>
                    <input
                      id={`rdr-${order.id}`}
                      type="tel"
                      value={riderPhone}
                      onChange={(e) => setRiderPhone(e.target.value)}
                      placeholder="+91 98480 00000"
                      className="field mt-1 h-9 text-xs"
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  onDispatch({
                    orderId: order.id,
                    orderStatus: "out_for_delivery",
                    rapidoTrackingUrl: trackingUrl,
                    riderPhone,
                  })
                }
                className="btn btn-brass h-10 w-full px-3 text-[11px]"
              >
                <Truck className="h-3.5 w-3.5" />
                {isDelivery
                  ? order.order_status === "out_for_delivery"
                    ? "Update Rider Details"
                    : "Save & Mark Out for Delivery"
                  : "Mark Ready for Pickup"}
              </button>

              {order.customer_phone && (
                <a
                  href={whatsappHref(order.customer_phone, whatsappTrackingMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline h-9 w-full px-3 text-[10.5px]"
                >
                  <Send className="h-3 w-3 text-brass" />
                  Send Tracking on WhatsApp
                </a>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    onDispatch({
                      orderId: order.id,
                      orderStatus: "completed",
                      rapidoTrackingUrl: trackingUrl,
                      riderPhone,
                    })
                  }
                  className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 border border-emerald-700/40 bg-emerald-950/[0.06] px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-900 hover:bg-emerald-700 hover:text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Mark Delivered
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    onDispatch({
                      orderId: order.id,
                      orderStatus: "cancelled",
                    })
                  }
                  title="Cancel order"
                  className="inline-flex h-9 w-9 items-center justify-center border border-line text-muted hover:border-red-800 hover:text-red-800"
                  aria-label={`Cancel order ${order.order_number}`}
                >
                  <XCircle className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Final Status
              </p>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em]",
                  order.order_status === "completed"
                    ? "bg-emerald-950/[0.08] text-emerald-900"
                    : "bg-red-950/[0.08] text-red-900",
                )}
              >
                {order.order_status === "completed" ? "Delivered" : "Cancelled"}
              </span>
              {order.rider_phone && (
                <p className="text-xs text-muted">Rider: {order.rider_phone}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function OnlineOrdersClient() {
  const {
    settings,
    orders,
    dispatchOnlineOrder,
    isBusy,
    chimeMuted,
    setChimeMuted,
    playOrderChime,
  } = useAdmin();
  const [tab, setTab] = useState<DispatchTab>("active");
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const onlineOrders = useMemo(
    () =>
      orders
        .filter((o) => o.order_type === "online_delivery" || o.order_type === "takeaway")
        .sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        ),
    [orders],
  );

  const counts = useMemo(() => {
    let active = 0;
    let outForDelivery = 0;
    let completed = 0;
    let cancelled = 0;
    for (const o of onlineOrders) {
      if (o.order_status === "preparing" || o.order_status === "running") active += 1;
      else if (o.order_status === "out_for_delivery") outForDelivery += 1;
      else if (o.order_status === "completed") completed += 1;
      else if (o.order_status === "cancelled") cancelled += 1;
    }
    return { active, outForDelivery, completed, cancelled };
  }, [onlineOrders]);

  const visibleOrders = useMemo(() => {
    return onlineOrders.filter((o) => {
      if (tab === "active")
        return o.order_status === "preparing" || o.order_status === "running";
      if (tab === "out_for_delivery") return o.order_status === "out_for_delivery";
      if (tab === "completed") return o.order_status === "completed";
      return o.order_status === "cancelled";
    });
  }, [onlineOrders, tab]);

  const handleTestChime = useCallback(() => {
    setChimeMuted(false);
    playOrderChime();
  }, [setChimeMuted, playOrderChime]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & Chime Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow eyebrow-rule">Live Prepaid Queue &amp; Rider Dispatch</p>
          <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
            Online Orders &amp; <span className="italic font-normal">Rapido Dispatch</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setChimeMuted(!chimeMuted)}
            className={cn(
              "inline-flex h-10 items-center gap-2 border px-3.5 text-xs font-semibold uppercase tracking-[0.14em]",
              chimeMuted
                ? "border-line bg-card text-muted"
                : "border-emerald-700/35 bg-emerald-950/[0.06] text-emerald-900",
            )}
          >
            {chimeMuted ? (
              <>
                <BellOff className="h-4 w-4" />
                Chime Muted
              </>
            ) : (
              <>
                <Bell className="h-4 w-4" />
                Chime Active
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleTestChime}
            className="inline-flex h-10 items-center gap-1.5 border border-line bg-card px-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-ink hover:border-ink"
          >
            Test Chime
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-line pb-4">
        {(
          [
            { key: "active", label: "Active Queue", count: counts.active },
            {
              key: "out_for_delivery",
              label: "Out for Delivery",
              count: counts.outForDelivery,
            },
            { key: "completed", label: "Completed", count: counts.completed },
            { key: "cancelled", label: "Cancelled", count: counts.cancelled },
          ] as const
        ).map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 border px-4 text-xs font-semibold uppercase tracking-[0.15em]",
                active
                  ? "border-ink bg-ink text-cream"
                  : "border-line bg-card text-muted hover:text-ink",
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  "px-1.5 py-0.5 text-[10px] tabular-nums",
                  active ? "bg-brass text-white" : "bg-cream text-muted",
                )}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Order Cards Feed */}
      {visibleOrders.length === 0 ? (
        <div className="border border-line bg-card p-14 text-center">
          <p className="font-serif text-2xl text-ink">No orders in this tab right now.</p>
          <p className="mt-2 text-sm text-muted">
            New Razorpay-verified online delivery and takeaway orders appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleOrders.map((order) => (
            <OnlineOrderCard
              key={order.id}
              order={order}
              nowMs={nowMs}
              isBusy={isBusy}
              restaurantName={settings.restaurant_name}
              kitchenLat={settings.lat}
              kitchenLng={settings.lng}
              onDispatch={dispatchOnlineOrder}
              onPrintSlip={(ord) => setPrintOrder(ord)}
            />
          ))}
        </div>
      )}

      {/* Reused 80mm Thermal Receipt Modal */}
      <ThermalBillModal
        order={printOrder}
        tableName={
          printOrder?.order_type === "takeaway"
            ? "Online Takeaway"
            : "Online Delivery (Rapido)"
        }
        settings={settings}
        isBusy={isBusy}
        onClose={() => setPrintOrder(null)}
      />
    </div>
  );
}
