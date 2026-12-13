"use client";

import { useEffect } from "react";
import { Printer, X } from "lucide-react";
import type { OrderItem } from "@/types/database";
import { formatISTReceiptDateTime } from "@/lib/posMath";
import PrintPortal from "./PrintPortal";

export interface KotSlipData {
  orderNumber: string;
  tableName: string;
  zoneLabel?: string;
  customerName: string;
  kotBatch: number;
  firedAt: string;
  items: OrderItem[];
}

function KotPaper({ slip }: { slip: KotSlipData }) {
  const totalQty = slip.items.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="thermal-paper mx-auto w-full max-w-[302px] px-3 py-4 text-[12px]">
      <div className="border-b border-dashed border-black pb-2 text-center">
        <p className="text-[11px] font-bold uppercase tracking-widest">
          *** KITCHEN ORDER TICKET ***
        </p>
        <p className="mt-1 text-[18px] font-extrabold uppercase leading-tight">
          {slip.tableName}
        </p>
        {slip.zoneLabel && (
          <p className="text-[11px] uppercase">{slip.zoneLabel}</p>
        )}
      </div>

      <div className="border-b border-dashed border-black py-2 text-[11px]">
        <div className="flex justify-between">
          <span>
            KOT #: <strong className="text-[13px]">{slip.kotBatch}</strong>
          </span>
          <span>Ord: {slip.orderNumber}</span>
        </div>
        <div className="mt-0.5 flex justify-between">
          <span>Time: {formatISTReceiptDateTime(slip.firedAt)}</span>
        </div>
        {slip.customerName && (
          <div className="mt-0.5">Guest: {slip.customerName}</div>
        )}
      </div>

      {/* Items table — strictly NO prices on KOT */}
      <div className="border-b border-dashed border-black py-2">
        <div className="mb-1.5 flex justify-between border-b border-dotted border-black pb-1 text-[11px] font-bold uppercase">
          <span>Dish &amp; Portion</span>
          <span>Qty</span>
        </div>

        <ul className="space-y-2">
          {slip.items.map((item) => (
            <li key={item.line_id}>
              <div className="flex items-start justify-between gap-2 text-[13px] font-bold">
                <span className="leading-snug">
                  {item.name}
                  {item.variant_label !== "Standard" ? ` [${item.variant_label}]` : ""}
                </span>
                <span className="shrink-0 text-[14px]">x{item.qty}</span>
              </div>
              {item.notes && (
                <p className="mt-0.5 pl-2 text-[11px] font-bold uppercase">
                  &gt;&gt; NOTE: {item.notes}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="pt-2 text-center text-[11px] font-bold uppercase">
        Total Qty: {totalQty} &middot; Priya&rsquo;s Kitchen Pass
      </div>
    </div>
  );
}

export default function KotSlipModal({
  slip,
  onClose,
}: {
  slip: KotSlipData | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!slip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [slip, onClose]);

  if (!slip) return null;

  return (
    <>
      <PrintPortal>
        <KotPaper slip={slip} />
      </PrintPortal>

      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kot-slip-title"
      >
        <div className="max-h-[92vh] w-full max-w-md overflow-y-auto border border-line bg-cream p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-line pb-3.5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                Kitchen Ticket Dispatched
              </p>
              <h2 id="kot-slip-title" className="font-serif text-2xl font-medium text-ink">
                KOT #{slip.kotBatch} &middot; {slip.tableName}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center border border-line bg-card text-ink"
              aria-label="Close KOT preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 80mm Paper Preview */}
          <div className="my-5 border border-line-strong bg-white shadow-xs">
            <KotPaper slip={slip} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-brass px-3"
            >
              <Printer className="h-4 w-4" />
              Print 80mm KOT
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-primary px-3"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
