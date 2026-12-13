"use client";

import { useMemo, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import type { Order, OrderType } from "@/types/database";
import { useAdmin } from "@/context/AdminContext";
import { getISTDateString, STORE_TIMEZONE } from "@/lib/storeStatus";
import { cn, formatINR, formatINRPrecise } from "@/lib/format";
import { formatISTReceiptDateTime } from "@/lib/posMath";

type DatePreset = "today" | "7d" | "month" | "custom";

function toISTDateKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: STORE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function csvCell(val: string | number): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function resolvePaymentParts(order: Order): {
  cash: number;
  upi: number;
  card: number;
  razorpay: number;
} {
  if (order.payment_method === "split" && order.payment_breakdown) {
    return {
      cash: Number(order.payment_breakdown.cash) || 0,
      upi: Number(order.payment_breakdown.upi) || 0,
      card: Number(order.payment_breakdown.card) || 0,
      razorpay: 0,
    };
  }
  if (order.payment_method === "cash") {
    return { cash: order.grand_total, upi: 0, card: 0, razorpay: 0 };
  }
  if (order.payment_method === "upi") {
    return { cash: 0, upi: order.grand_total, card: 0, razorpay: 0 };
  }
  if (order.payment_method === "card") {
    return { cash: 0, upi: 0, card: order.grand_total, razorpay: 0 };
  }
  return { cash: 0, upi: 0, card: 0, razorpay: order.grand_total };
}

const CHANNEL_META: Array<{ key: OrderType; label: string }> = [
  { key: "dine_in", label: "Dine-In POS" },
  { key: "online_delivery", label: "Online Delivery (Rapido)" },
  { key: "takeaway", label: "Takeaway (POS & Online)" },
];

export default function AdminReportsPage() {
  const { settings, orders } = useAdmin();

  const todayIST = getISTDateString();
  const sevenDaysAgoIST = getISTDateString(new Date(), -6);
  const monthStartIST = `${todayIST.slice(0, 7)}-01`;

  const [preset, setPreset] = useState<DatePreset>("today");
  const [customFrom, setCustomFrom] = useState(sevenDaysAgoIST);
  const [customTo, setCustomTo] = useState(todayIST);

  const { rangeFrom, rangeTo, rangeLabel } = useMemo(() => {
    if (preset === "today") {
      return { rangeFrom: todayIST, rangeTo: todayIST, rangeLabel: `Today (${todayIST})` };
    }
    if (preset === "7d") {
      return {
        rangeFrom: sevenDaysAgoIST,
        rangeTo: todayIST,
        rangeLabel: `Last 7 Days (${sevenDaysAgoIST} to ${todayIST})`,
      };
    }
    if (preset === "month") {
      return {
        rangeFrom: monthStartIST,
        rangeTo: todayIST,
        rangeLabel: `This Month (${monthStartIST} to ${todayIST})`,
      };
    }
    const from = customFrom <= customTo ? customFrom : customTo;
    const to = customFrom <= customTo ? customTo : customFrom;
    return { rangeFrom: from, rangeTo: to, rangeLabel: `${from} to ${to}` };
  }, [preset, todayIST, sevenDaysAgoIST, monthStartIST, customFrom, customTo]);

  // Unified paid, non-cancelled orders across Dine-In POS, Online Delivery & Takeaway
  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => o.payment_status === "paid" && o.order_status !== "cancelled")
      .filter((o) => {
        const key = toISTDateKey(o.created_at);
        return key >= rangeFrom && key <= rangeTo;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [orders, rangeFrom, rangeTo]);

  // 1. Channel Split
  const channelRows = useMemo(() => {
    const map = new Map<
      OrderType,
      { count: number; subtotal: number; gst: number; grandTotal: number }
    >();
    for (const c of CHANNEL_META) {
      map.set(c.key, { count: 0, subtotal: 0, gst: 0, grandTotal: 0 });
    }
    for (const o of filteredOrders) {
      const bucket = map.get(o.order_type);
      if (bucket) {
        bucket.count += 1;
        bucket.subtotal = round2(bucket.subtotal + o.subtotal);
        bucket.gst = round2(bucket.gst + o.cgst + o.sgst);
        bucket.grandTotal = round2(bucket.grandTotal + o.grand_total);
      }
    }
    return CHANNEL_META.map((c) => ({
      ...c,
      ...(map.get(c.key) ?? { count: 0, subtotal: 0, gst: 0, grandTotal: 0 }),
    }));
  }, [filteredOrders]);

  // 2. Payment Reconciliation (accurately splitting split bills)
  const paymentRows = useMemo(() => {
    const acc = {
      cash: { count: 0, amount: 0 },
      upi: { count: 0, amount: 0 },
      card: { count: 0, amount: 0 },
      razorpay: { count: 0, amount: 0 },
    };

    for (const o of filteredOrders) {
      const p = resolvePaymentParts(o);
      if (p.cash > 0) {
        acc.cash.count += 1;
        acc.cash.amount = round2(acc.cash.amount + p.cash);
      }
      if (p.upi > 0) {
        acc.upi.count += 1;
        acc.upi.amount = round2(acc.upi.amount + p.upi);
      }
      if (p.card > 0) {
        acc.card.count += 1;
        acc.card.amount = round2(acc.card.amount + p.card);
      }
      if (p.razorpay > 0) {
        acc.razorpay.count += 1;
        acc.razorpay.amount = round2(acc.razorpay.amount + p.razorpay);
      }
    }

    return [
      { key: "cash", label: "Cash (Dine-In / Counter)", ...acc.cash },
      { key: "upi", label: "UPI / QR (Dine-In / Counter)", ...acc.upi },
      { key: "card", label: "Card POS (Dine-In / Counter)", ...acc.card },
      { key: "razorpay", label: "Razorpay Prepaid Online", ...acc.razorpay },
    ];
  }, [filteredOrders]);

  // 3. Unified GST & Fee Summary
  const gstSummary = useMemo(() => {
    let grossSubtotal = 0;
    let discounts = 0;
    let cgst = 0;
    let sgst = 0;
    let packaging = 0;
    let delivery = 0;
    let grandTotal = 0;

    for (const o of filteredOrders) {
      grossSubtotal = round2(grossSubtotal + o.subtotal);
      discounts = round2(discounts + o.discount);
      cgst = round2(cgst + o.cgst);
      sgst = round2(sgst + o.sgst);
      packaging = round2(packaging + o.packaging_fee);
      delivery = round2(delivery + o.delivery_fee);
      grandTotal = round2(grandTotal + o.grand_total);
    }

    const taxableValue = round2(Math.max(0, grossSubtotal - discounts));
    const totalGst = round2(cgst + sgst);
    const avgOrder =
      filteredOrders.length > 0 ? round2(grandTotal / filteredOrders.length) : 0;

    return {
      grossSubtotal,
      discounts,
      taxableValue,
      cgst,
      sgst,
      totalGst,
      packaging,
      delivery,
      grandTotal,
      avgOrder,
    };
  }, [filteredOrders]);

  // 4. Top 10 Selling Dishes
  const topDishes = useMemo(() => {
    const map = new Map<
      string,
      { name: string; qty: number; revenue: number; portions: Map<string, number> }
    >();

    for (const o of filteredOrders) {
      for (const item of o.items) {
        const entry = map.get(item.name) ?? {
          name: item.name,
          qty: 0,
          revenue: 0,
          portions: new Map<string, number>(),
        };
        entry.qty += item.qty;
        entry.revenue = round2(entry.revenue + item.price * item.qty);
        const portion = item.variant_label || "Standard";
        entry.portions.set(portion, (entry.portions.get(portion) ?? 0) + item.qty);
        map.set(item.name, entry);
      }
    }

    return [...map.values()]
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 10)
      .map((d) => ({
        ...d,
        portionSummary: [...d.portions.entries()]
          .map(([label, q]) => `${label} (${q})`)
          .join(", "),
      }));
  }, [filteredOrders]);

  // 5. 1-Click CA CSV Export
  const handleExportCsv = () => {
    const header = [
      "Order Number",
      "IST Date & Time",
      "Channel",
      "Order Status",
      "Customer Name",
      "Customer Phone",
      "Items Summary",
      "Subtotal (INR)",
      "Discount (INR)",
      "Taxable Value (INR)",
      "CGST 2.5% (INR)",
      "SGST 2.5% (INR)",
      "Total GST (INR)",
      "Packaging Fee (INR)",
      "Delivery Fee (INR)",
      "Grand Total (INR)",
      "Payment Method",
      "Cash (INR)",
      "UPI (INR)",
      "Card (INR)",
      "Razorpay Online (INR)",
      "Razorpay Payment ID",
    ];

    const rows = filteredOrders.map((o) => {
      const p = resolvePaymentParts(o);
      const taxable = round2(Math.max(0, o.subtotal - o.discount));
      const itemsText = o.items
        .map(
          (i) =>
            `${i.qty}x ${i.name}${i.variant_label !== "Standard" ? ` [${i.variant_label}]` : ""}`,
        )
        .join(" | ");
      return [
        o.order_number,
        formatISTReceiptDateTime(o.created_at),
        o.order_type,
        o.order_status,
        o.customer_name,
        o.customer_phone,
        itemsText,
        o.subtotal.toFixed(2),
        o.discount.toFixed(2),
        taxable.toFixed(2),
        o.cgst.toFixed(2),
        o.sgst.toFixed(2),
        round2(o.cgst + o.sgst).toFixed(2),
        o.packaging_fee.toFixed(2),
        o.delivery_fee.toFixed(2),
        o.grand_total.toFixed(2),
        o.payment_method,
        p.cash.toFixed(2),
        p.upi.toFixed(2),
        p.card.toFixed(2),
        p.razorpay.toFixed(2),
        o.razorpay_payment_id ?? "",
      ];
    });

    const summaryBlock = [
      [],
      ["SUMMARY", rangeLabel, `GSTIN: ${settings.gstin}`, `FSSAI: ${settings.fssai_no}`],
      ["Paid Orders", filteredOrders.length],
      ["Gross Subtotal", gstSummary.grossSubtotal.toFixed(2)],
      ["Discounts", gstSummary.discounts.toFixed(2)],
      ["Taxable Value", gstSummary.taxableValue.toFixed(2)],
      ["CGST (2.5%)", gstSummary.cgst.toFixed(2)],
      ["SGST (2.5%)", gstSummary.sgst.toFixed(2)],
      ["Total GST (5%)", gstSummary.totalGst.toFixed(2)],
      ["Packaging Charges", gstSummary.packaging.toFixed(2)],
      ["Delivery Charges", gstSummary.delivery.toFixed(2)],
      ["Grand Total Collected", gstSummary.grandTotal.toFixed(2)],
    ];

    const csvLines = [header, ...rows, ...summaryBlock]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csvLines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `priyas-kitchen-sales-${todayIST}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow eyebrow-rule">Unified Accounting &amp; Tax Ledger</p>
          <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
            Sales &amp; <span className="italic font-normal">GST Reports</span>
          </h1>
          <p className="mt-2 text-xs text-muted">
            GSTIN <span className="font-mono font-semibold text-ink">{settings.gstin}</span>{" "}
            &middot; Combining paid Dine-In POS, Online Delivery &amp; Takeaway orders ({rangeLabel}).
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="btn btn-primary shrink-0"
        >
          <Download className="h-4 w-4" />
          Export CA CSV
        </button>
      </div>

      {/* Date Range Filter Bar */}
      <section className="flex flex-col justify-between gap-4 border border-line bg-card p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "today", label: "Today" },
              { key: "7d", label: "Last 7 Days" },
              { key: "month", label: "This Month" },
              { key: "custom", label: "Custom Range" },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setPreset(f.key)}
              className={cn(
                "h-9 border px-3.5 text-xs font-semibold uppercase tracking-[0.14em]",
                preset === f.key
                  ? "border-ink bg-ink text-cream"
                  : "border-line bg-cream text-muted hover:text-ink",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {preset === "custom" && (
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label htmlFor="rep-from" className="font-semibold uppercase tracking-[0.12em] text-subtle">
              From
            </label>
            <input
              id="rep-from"
              type="date"
              value={customFrom}
              max={todayIST}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="field h-9 w-40 text-xs"
            />
            <label htmlFor="rep-to" className="font-semibold uppercase tracking-[0.12em] text-subtle">
              To
            </label>
            <input
              id="rep-to"
              type="date"
              value={customTo}
              max={todayIST}
              onChange={(e) => setCustomTo(e.target.value)}
              className="field h-9 w-40 text-xs"
            />
          </div>
        )}
      </section>

      {/* Executive KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-line bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
            Total Paid Revenue
          </p>
          <p className="mt-2 font-serif text-4xl font-medium tabular-nums text-ink">
            {formatINRPrecise(gstSummary.grandTotal)}
          </p>
        </div>
        <div className="border border-line bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
            Paid Orders
          </p>
          <p className="mt-2 font-serif text-4xl font-medium tabular-nums text-ink">
            {filteredOrders.length}
          </p>
        </div>
        <div className="border border-line bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
            Average Bill Value
          </p>
          <p className="mt-2 font-serif text-4xl font-medium tabular-nums text-ink">
            {formatINR(Math.round(gstSummary.avgOrder))}
          </p>
        </div>
        <div className="border border-line bg-card p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
            Total GST Liability (5%)
          </p>
          <p className="mt-2 font-serif text-4xl font-medium tabular-nums text-brass">
            {formatINRPrecise(gstSummary.totalGst)}
          </p>
        </div>
      </section>

      {/* Corporate Tables Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Table 1: Channel Split */}
        <section className="border border-line bg-card">
          <div className="border-b border-line px-6 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
              Revenue By Source
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-medium text-ink">Channel Split</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream/70 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-subtle">
                <tr>
                  <th className="px-6 py-3">Channel</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                  <th className="px-6 py-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {channelRows.map((row) => {
                  const share =
                    gstSummary.grandTotal > 0
                      ? ((row.grandTotal / gstSummary.grandTotal) * 100).toFixed(1)
                      : "0.0";
                  return (
                    <tr key={row.key}>
                      <td className="px-6 py-3.5 font-medium text-ink">{row.label}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-muted">
                        {row.count}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                        {formatINRPrecise(row.grandTotal)}
                      </td>
                      <td className="px-6 py-3.5 text-right tabular-nums text-muted">
                        {share}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-line-strong bg-cream/80 font-semibold text-ink">
                <tr>
                  <td className="px-6 py-3.5">Total All Channels</td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {filteredOrders.length}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {formatINRPrecise(gstSummary.grandTotal)}
                  </td>
                  <td className="px-6 py-3.5 text-right tabular-nums">100.0%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Table 2: Payment Reconciliation */}
        <section className="border border-line bg-card">
          <div className="border-b border-line px-6 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
              Tender Settlement (Incl. Split Bills)
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-medium text-ink">
              Payment Reconciliation
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream/70 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-subtle">
                <tr>
                  <th className="px-6 py-3">Payment Tender</th>
                  <th className="px-4 py-3 text-right">Entries</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-6 py-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {paymentRows.map((row) => {
                  const share =
                    gstSummary.grandTotal > 0
                      ? ((row.amount / gstSummary.grandTotal) * 100).toFixed(1)
                      : "0.0";
                  return (
                    <tr key={row.key}>
                      <td className="px-6 py-3.5 font-medium text-ink">{row.label}</td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-muted">
                        {row.count}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                        {formatINRPrecise(row.amount)}
                      </td>
                      <td className="px-6 py-3.5 text-right tabular-nums text-muted">
                        {share}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-line-strong bg-cream/80 font-semibold text-ink">
                <tr>
                  <td className="px-6 py-3.5">Total Reconciled</td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {filteredOrders.length} bills
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {formatINRPrecise(
                      round2(paymentRows.reduce((s, r) => s + r.amount, 0)),
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-right tabular-nums">100.0%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Table 3: GST & Fee Summary */}
        <section className="border border-line bg-card">
          <div className="border-b border-line px-6 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
              Tax Filing Breakdown
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-medium text-ink">GST Summary</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream/70 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-subtle">
                <tr>
                  <th className="px-6 py-3">Component</th>
                  <th className="px-6 py-3 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="px-6 py-3 text-muted">Gross Item Subtotal</td>
                  <td className="px-6 py-3 text-right font-medium tabular-nums text-ink">
                    {formatINRPrecise(gstSummary.grossSubtotal)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-muted">Less: Discounts &amp; Promo Codes</td>
                  <td className="px-6 py-3 text-right font-medium tabular-nums text-emerald-800">
                    &minus;{formatINRPrecise(gstSummary.discounts)}
                  </td>
                </tr>
                <tr className="bg-cream/40">
                  <td className="px-6 py-3 font-medium text-ink">Net Taxable Value</td>
                  <td className="px-6 py-3 text-right font-semibold tabular-nums text-ink">
                    {formatINRPrecise(gstSummary.taxableValue)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-muted">CGST (2.5%)</td>
                  <td className="px-6 py-3 text-right tabular-nums text-ink">
                    {formatINRPrecise(gstSummary.cgst)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-muted">SGST (2.5%)</td>
                  <td className="px-6 py-3 text-right tabular-nums text-ink">
                    {formatINRPrecise(gstSummary.sgst)}
                  </td>
                </tr>
                <tr className="bg-brass-tint/60">
                  <td className="px-6 py-3 font-semibold text-brass">Total GST (5.0%)</td>
                  <td className="px-6 py-3 text-right font-semibold tabular-nums text-brass">
                    {formatINRPrecise(gstSummary.totalGst)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-muted">Packaging Charges</td>
                  <td className="px-6 py-3 text-right tabular-nums text-ink">
                    {formatINRPrecise(gstSummary.packaging)}
                  </td>
                </tr>
                <tr>
                  <td className="px-6 py-3 text-muted">Delivery Charges</td>
                  <td className="px-6 py-3 text-right tabular-nums text-ink">
                    {formatINRPrecise(gstSummary.delivery)}
                  </td>
                </tr>
              </tbody>
              <tfoot className="border-t border-line-strong bg-cream/80 font-semibold text-ink">
                <tr>
                  <td className="px-6 py-3.5">Grand Total Collected</td>
                  <td className="px-6 py-3.5 text-right font-serif text-xl tabular-nums">
                    {formatINRPrecise(gstSummary.grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Table 4: Top 10 Selling Dishes */}
        <section className="border border-line bg-card">
          <div className="border-b border-line px-6 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
              Kitchen Velocity
            </p>
            <h2 className="mt-0.5 font-serif text-2xl font-medium text-ink">
              Top 10 Selling Dishes
            </h2>
          </div>

          {topDishes.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <FileSpreadsheet className="h-6 w-6 text-subtle" strokeWidth={1.5} />
              <p className="mt-3 text-sm text-muted">
                No paid orders in the selected date window.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-cream/70 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-subtle">
                  <tr>
                    <th className="px-6 py-3">#</th>
                    <th className="px-3 py-3">Dish &amp; Portions</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-6 py-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {topDishes.map((dish, idx) => (
                    <tr key={dish.name}>
                      <td className="px-6 py-3 font-mono text-xs text-subtle">
                        {String(idx + 1).padStart(2, "0")}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-ink">{dish.name}</p>
                        <p className="text-[11px] text-subtle">{dish.portionSummary}</p>
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-ink">
                        {dish.qty}
                      </td>
                      <td className="px-6 py-3 text-right font-semibold tabular-nums text-ink">
                        {formatINR(dish.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
