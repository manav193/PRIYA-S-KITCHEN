"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Printer,
  Smartphone,
  Split,
  X,
} from "lucide-react";
import type { Order, PaymentBreakdown, PaymentMethod, Settings } from "@/types/database";
import { consolidateReceiptItems, formatISTReceiptDateTime } from "@/lib/posMath";
import { cn, formatINR } from "@/lib/format";
import PrintPortal from "./PrintPortal";

type PosSettlementMode = "cash" | "upi" | "card" | "split";

function formatPaymentSummary(
  method: PaymentMethod,
  breakdown: PaymentBreakdown | null,
  grandTotal: number,
): string {
  if (method === "split" && breakdown) {
    const parts: string[] = [];
    if (breakdown.cash && breakdown.cash > 0) parts.push(`Cash ₹${breakdown.cash}`);
    if (breakdown.upi && breakdown.upi > 0) parts.push(`UPI ₹${breakdown.upi}`);
    if (breakdown.card && breakdown.card > 0) parts.push(`Card ₹${breakdown.card}`);
    return parts.length > 0 ? `SPLIT (${parts.join(" + ")})` : `SPLIT (₹${grandTotal})`;
  }
  return `${method.toUpperCase()} (₹${grandTotal})`;
}

function ThermalReceiptPaper({
  order,
  tableName,
  cashier,
  settings,
  previewMethod,
  previewBreakdown,
}: {
  order: Order;
  tableName: string;
  cashier: string;
  settings: Settings;
  previewMethod?: PaymentMethod;
  previewBreakdown?: PaymentBreakdown | null;
}) {
  const lines = useMemo(() => consolidateReceiptItems(order.items), [order.items]);
  const halfGst = (settings.gst_percent / 2).toFixed(1);
  const isPaid = order.payment_status === "paid";
  const effectiveMethod = isPaid ? order.payment_method : previewMethod;
  const effectiveBreakdown = isPaid ? order.payment_breakdown : previewBreakdown ?? null;

  return (
    <div className="thermal-paper mx-auto w-full max-w-[304px] px-3 py-4 text-[11.5px]">
      {/* Brand Header */}
      <div className="border-b border-dashed border-black pb-2.5 text-center">
        <p className="text-[16px] font-extrabold uppercase tracking-wide">
          {settings.restaurant_name.toUpperCase()}
        </p>
        <p className="mt-0.5 text-[10.5px] font-bold">
          By SBT - Sri Balaji Tiffins 1989
        </p>
        <p className="mt-0.5 text-[10.5px]">
          {settings.address} &bull; Ph: {settings.phone}
        </p>
        <p className="mt-1 text-[10px]">
          GSTIN: {settings.gstin} | FSSAI: {settings.fssai_no}
        </p>
        <p className="mt-1 text-[10.5px] font-bold uppercase tracking-widest">
          *** TAX INVOICE ***
        </p>
      </div>

      {/* Bill Metadata */}
      <div className="border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between">
          <span>
            Bill No: <strong>{order.order_number}</strong>
          </span>
          <span>KOTs: {order.kot_count}</span>
        </div>
        <div className="mt-0.5 flex justify-between">
          <span>Date: {formatISTReceiptDateTime(order.updated_at || order.created_at)}</span>
        </div>
        <div className="mt-0.5 flex justify-between">
          <span>
            {order.order_type === "online_delivery"
              ? "Delivery:"
              : order.order_type === "takeaway"
                ? "Channel:"
                : "Table:"}{" "}
            <strong>{tableName}</strong>
          </span>
          <span>Cashier: {cashier || "POS Desk"}</span>
        </div>
        {order.customer_name && (
          <div className="mt-0.5">
            Guest: {order.customer_name}
            {order.customer_phone ? ` (${order.customer_phone})` : ""}
          </div>
        )}
        {order.delivery_address && (
          <div className="mt-0.5 text-[10px] leading-snug">
            Addr: {order.delivery_address}
          </div>
        )}
      </div>

      {/* Itemized Table */}
      <div className="border-b border-dashed border-black py-2">
        <div className="grid grid-cols-12 border-b border-dotted border-black pb-1 text-[10.5px] font-bold uppercase">
          <span className="col-span-6">Item</span>
          <span className="col-span-2 text-right">Qty</span>
          <span className="col-span-2 text-right">Rate</span>
          <span className="col-span-2 text-right">Amt</span>
        </div>

        <ul className="mt-1.5 space-y-1.5">
          {lines.map((line) => (
            <li key={line.key} className="grid grid-cols-12 items-start text-[11px]">
              <span className="col-span-6 pr-1 leading-tight">
                {line.name}
                {line.variant_label !== "Standard" ? ` (${line.variant_label})` : ""}
              </span>
              <span className="col-span-2 text-right">{line.qty}</span>
              <span className="col-span-2 text-right">{line.rate}</span>
              <span className="col-span-2 text-right font-semibold">
                {line.amount.toFixed(0)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Tax & Totals Breakdown */}
      <div className="border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>₹{order.subtotal.toFixed(2)}</span>
        </div>
        {order.discount > 0 && (
          <div className="mt-0.5 flex justify-between">
            <span>Discount</span>
            <span>-₹{order.discount.toFixed(2)}</span>
          </div>
        )}
        {order.delivery_fee > 0 && (
          <div className="mt-0.5 flex justify-between">
            <span>Delivery ({order.distance_km ? `${order.distance_km} km` : "Rapido"})</span>
            <span>₹{order.delivery_fee.toFixed(2)}</span>
          </div>
        )}
        {order.packaging_fee > 0 && (
          <div className="mt-0.5 flex justify-between">
            <span>Packaging</span>
            <span>₹{order.packaging_fee.toFixed(2)}</span>
          </div>
        )}
        <div className="mt-0.5 flex justify-between">
          <span>CGST ({halfGst}%)</span>
          <span>₹{order.cgst.toFixed(2)}</span>
        </div>
        <div className="mt-0.5 flex justify-between">
          <span>SGST ({halfGst}%)</span>
          <span>₹{order.sgst.toFixed(2)}</span>
        </div>

        <div className="mt-1.5 flex justify-between border-y border-double border-black py-1.5 text-[14px] font-extrabold">
          <span>GRAND TOTAL</span>
          <span>₹{order.grand_total}</span>
        </div>

        <div className="mt-1.5 flex justify-between text-[10.5px] font-bold uppercase">
          <span>Status: {isPaid ? "PAID" : "UNPAID / BILLED"}</span>
          {effectiveMethod && (
            <span>
              {formatPaymentSummary(effectiveMethod, effectiveBreakdown, order.grand_total)}
            </span>
          )}
        </div>
      </div>

      {/* Footer Note */}
      <div className="pt-2.5 text-center text-[10.5px] leading-snug">
        <p className="font-bold">Thank you for dining at Priya&rsquo;s Kitchen</p>
        <p className="mt-0.5">Catering Available for All Occasions</p>
      </div>
    </div>
  );
}

export default function ThermalBillModal({
  order,
  tableName,
  settings,
  isBusy,
  onSettle,
  onClose,
}: {
  order: Order | null;
  tableName: string;
  settings: Settings;
  isBusy: boolean;
  onSettle?: (input: {
    orderId: string;
    paymentMethod: PosSettlementMode;
    paymentBreakdown: PaymentBreakdown;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [cashier, setCashier] = useState("POS Desk");
  const [mode, setMode] = useState<PosSettlementMode>("cash");
  const [splitCash, setSplitCash] = useState<number>(0);
  const [splitUpi, setSplitUpi] = useState<number>(0);
  const [splitCard, setSplitCard] = useState<number>(0);
  const [splitError, setSplitError] = useState<string | null>(null);

  const orderId = order?.id ?? null;
  const orderGrandTotal = order?.grand_total ?? 0;

  useEffect(() => {
    if (!orderId) return;
    setMode("cash");
    const halfCash = Math.floor(orderGrandTotal / 2);
    setSplitCash(halfCash);
    setSplitUpi(orderGrandTotal - halfCash);
    setSplitCard(0);
    setSplitError(null);
  }, [orderId, orderGrandTotal]);

  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [order, onClose]);

  if (!order) return null;

  const isPaid = order.payment_status === "paid";
  const splitSum = (Number(splitCash) || 0) + (Number(splitUpi) || 0) + (Number(splitCard) || 0);
  const splitDiff = order.grand_total - splitSum;

  const buildBreakdown = (): PaymentBreakdown => {
    if (mode === "cash") return { cash: order.grand_total };
    if (mode === "upi") return { upi: order.grand_total };
    if (mode === "card") return { card: order.grand_total };
    return {
      ...(splitCash > 0 ? { cash: splitCash } : {}),
      ...(splitUpi > 0 ? { upi: splitUpi } : {}),
      ...(splitCard > 0 ? { card: splitCard } : {}),
    };
  };

  const handleCashSplitChange = (val: number) => {
    const clean = Math.max(0, Math.round(val || 0));
    setSplitCash(clean);
    const rem = Math.max(0, order.grand_total - clean - splitCard);
    setSplitUpi(rem);
    setSplitError(null);
  };

  const handleSettleClick = async () => {
    if (!onSettle) return;
    if (mode === "split" && splitSum !== order.grand_total) {
      setSplitError(
        `Split amounts equal ₹${splitSum}, which differs from Grand Total ₹${order.grand_total}.`,
      );
      return;
    }
    setSplitError(null);
    await onSettle({
      orderId: order.id,
      paymentMethod: mode,
      paymentBreakdown: buildBreakdown(),
    });
  };

  return (
    <>
      <PrintPortal>
        <ThermalReceiptPaper
          order={order}
          tableName={tableName}
          cashier={cashier}
          settings={settings}
          previewMethod={mode}
          previewBreakdown={buildBreakdown()}
        />
      </PrintPortal>

      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-ink/65 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="thermal-bill-title"
      >
        <div className="max-h-[94vh] w-full max-w-4xl overflow-y-auto border border-line bg-cream p-5 sm:p-7">
          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                80mm Thermal Tax Invoice &amp; Settlement
              </p>
              <h2 id="thermal-bill-title" className="font-serif text-2xl font-medium text-ink sm:text-3xl">
                {order.order_number} &middot; {tableName}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center border border-line bg-card text-ink hover:border-ink"
              aria-label="Close receipt modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* Left: Authentic 80mm Thermal Paper Preview */}
            <div className="flex flex-col items-center lg:col-span-6">
              <div className="w-full max-w-[316px] border border-line-strong bg-white p-1.5 shadow-xs">
                <ThermalReceiptPaper
                  order={order}
                  tableName={tableName}
                  cashier={cashier}
                  settings={settings}
                  previewMethod={mode}
                  previewBreakdown={buildBreakdown()}
                />
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-outline mt-4 w-full max-w-[316px]"
              >
                <Printer className="h-4 w-4" />
                Print 80mm Thermal Receipt
              </button>
            </div>

            {/* Right: Settlement Desk (or Paid Summary for Reprints) */}
            <div className="flex flex-col justify-between border border-line bg-card p-6 lg:col-span-6">
              {isPaid ? (
                <div className="space-y-5">
                  <div className="flex items-center gap-3 border border-emerald-700/30 bg-emerald-950/[0.05] p-4 text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em]">
                        Settled &amp; Closed
                      </p>
                      <p className="mt-0.5 text-sm font-medium">
                        {formatPaymentSummary(
                          order.payment_method,
                          order.payment_breakdown,
                          order.grand_total,
                        )}
                      </p>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reprint-cashier" className="label">
                      Cashier Label on Receipt
                    </label>
                    <input
                      id="reprint-cashier"
                      type="text"
                      value={cashier}
                      onChange={(e) => setCashier(e.target.value)}
                      className="field h-10 text-sm"
                    />
                  </div>

                  <p className="text-xs leading-relaxed text-muted">
                    Use <strong>Print 80mm Thermal Receipt</strong> to issue a duplicate guest copy
                    or accounting slip on any 80mm POS thermal printer.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-baseline justify-between border-b border-line pb-4">
                    <span className="text-xs font-semibold uppercase tracking-[0.18em] text-subtle">
                      Payable Grand Total
                    </span>
                    <span className="font-serif text-4xl font-semibold tabular-nums text-ink">
                      {formatINR(order.grand_total)}
                    </span>
                  </div>

                  <div>
                    <label htmlFor="pos-cashier" className="label">
                      Cashier Name
                    </label>
                    <input
                      id="pos-cashier"
                      type="text"
                      value={cashier}
                      onChange={(e) => setCashier(e.target.value)}
                      placeholder="POS Desk"
                      className="field h-10 text-sm"
                    />
                  </div>

                  <fieldset>
                    <legend className="label">Select Settlement Mode *</legend>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(
                        [
                          { key: "cash", label: "Cash", icon: Banknote },
                          { key: "upi", label: "UPI / QR", icon: Smartphone },
                          { key: "card", label: "Card", icon: CreditCard },
                          { key: "split", label: "Split Payment", icon: Split },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = mode === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setMode(opt.key);
                              setSplitError(null);
                            }}
                            className={cn(
                              "flex h-11 items-center gap-2.5 border px-3.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors",
                              active
                                ? "border-ink bg-ink text-cream"
                                : "border-line-strong bg-cream/60 text-ink hover:border-ink",
                            )}
                          >
                            <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  {/* Split Payment Breakdown Inputs */}
                  {mode === "split" && (
                    <div className="space-y-3 border border-brass/35 bg-brass-tint/70 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold uppercase tracking-[0.14em] text-ink">
                          Split Breakdown
                        </span>
                        <span
                          className={cn(
                            "font-semibold tabular-nums",
                            splitDiff === 0 ? "text-emerald-800" : "text-red-800",
                          )}
                        >
                          {splitDiff === 0
                            ? "Balanced ✓"
                            : splitDiff > 0
                              ? `₹${splitDiff} remaining`
                              : `₹${Math.abs(splitDiff)} over`}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label htmlFor="sp-cash" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                            Cash (₹)
                          </label>
                          <input
                            id="sp-cash"
                            type="number"
                            min={0}
                            value={splitCash}
                            onChange={(e) => handleCashSplitChange(Number(e.target.value))}
                            className="field mt-1 h-9 text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label htmlFor="sp-upi" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                            UPI (₹)
                          </label>
                          <input
                            id="sp-upi"
                            type="number"
                            min={0}
                            value={splitUpi}
                            onChange={(e) => {
                              setSplitUpi(Math.max(0, Math.round(Number(e.target.value) || 0)));
                              setSplitError(null);
                            }}
                            className="field mt-1 h-9 text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label htmlFor="sp-card" className="text-[10px] font-semibold uppercase tracking-[0.14em] text-subtle">
                            Card (₹)
                          </label>
                          <input
                            id="sp-card"
                            type="number"
                            min={0}
                            value={splitCard}
                            onChange={(e) => {
                              setSplitCard(Math.max(0, Math.round(Number(e.target.value) || 0)));
                              setSplitError(null);
                            }}
                            className="field mt-1 h-9 text-sm tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {splitError && (
                    <p className="border border-red-900/30 bg-red-950/[0.04] px-3 py-2 text-xs font-medium text-red-900">
                      {splitError}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2.5 border-t border-line pt-4">
                {!isPaid && onSettle ? (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleSettleClick}
                    className="btn btn-brass w-full"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isBusy
                      ? "Settling..."
                      : `Settle ${formatINR(order.grand_total)} & Close Table`}
                  </button>
                ) : (
                  <button type="button" onClick={onClose} className="btn btn-primary w-full">
                    Done
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
