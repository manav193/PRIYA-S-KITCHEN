/**
 * Deterministic POS billing, KOT batching, elapsed-time & 80mm receipt math.
 */
import type { OrderItem } from "@/types/database";
import { STORE_TIMEZONE } from "@/lib/storeStatus";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface PosBillTotals {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  packagingFee: number;
  grandTotal: number;
}

export function calculatePosTotals({
  items,
  discount = 0,
  gstPercent = 5,
  packagingFee = 0,
}: {
  items: Pick<OrderItem, "price" | "qty">[];
  discount?: number;
  gstPercent?: number;
  packagingFee?: number;
}): PosBillTotals {
  const subtotal = round2(items.reduce((sum, l) => sum + l.price * l.qty, 0));
  const clampedDiscount = round2(Math.max(0, Math.min(subtotal, discount)));
  const taxableAmount = round2(Math.max(0, subtotal - clampedDiscount));
  const halfRate = Math.max(0, gstPercent) / 2;
  const cgst = round2((taxableAmount * halfRate) / 100);
  const sgst = round2((taxableAmount * halfRate) / 100);
  const pkg = round2(Math.max(0, packagingFee));
  const grandTotal = Math.round(taxableAmount + cgst + sgst + pkg);

  return {
    subtotal,
    discount: clampedDiscount,
    taxableAmount,
    cgst,
    sgst,
    packagingFee: pkg,
    grandTotal,
  };
}

export interface ConsolidatedReceiptLine {
  key: string;
  name: string;
  variant_label: string;
  qty: number;
  rate: number;
  amount: number;
}

/**
 * Consolidates multi-batch KOT lines sharing the same dish + portion + price
 * so the 80mm customer receipt reads cleanly without duplicate rows.
 */
export function consolidateReceiptItems(items: OrderItem[]): ConsolidatedReceiptLine[] {
  const map = new Map<string, ConsolidatedReceiptLine>();
  for (const item of items) {
    const key = `${item.item_id}::${item.variant_label}::${item.price}`;
    const existing = map.get(key);
    if (existing) {
      existing.qty += item.qty;
      existing.amount = round2(existing.qty * existing.rate);
    } else {
      map.set(key, {
        key,
        name: item.name,
        variant_label: item.variant_label,
        qty: item.qty,
        rate: item.price,
        amount: round2(item.qty * item.price),
      });
    }
  }
  return [...map.values()];
}

/** Formats `occupied_since` into live elapsed dining duration, e.g. "24m" or "1h 12m". */
export function formatElapsedDuration(
  occupiedSinceIso: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  if (!occupiedSinceIso) return "Just seated";
  const startMs = new Date(occupiedSinceIso).getTime();
  if (!Number.isFinite(startMs)) return "Just seated";
  const mins = Math.max(0, Math.floor((nowMs - startMs) / 60_000));
  if (mins < 1) return "Just seated";
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Generates `PKYYMMDD-XXXX` in IST matching `public.generate_order_number()`. */
export function generateClientOrderNumber(seqHint = 1001, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: STORE_TIMEZONE,
    year: "2-digit",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const yy = parts.find((p) => p.type === "year")?.value ?? "26";
  const mm = parts.find((p) => p.type === "month")?.value ?? "12";
  const dd = parts.find((p) => p.type === "day")?.value ?? "13";
  return `PK${yy}${mm}${dd}-${String(seqHint).padStart(4, "0")}`;
}

/**
 * Generates a collision-safe `PKYYMMDD-XXXX` order number for client-initiated
 * POS orders without relying on `orders.length` (which saturates at `.limit(200)`).
 */
export function generateUniquePosOrderNumber(
  existingOrderNumbers: Iterable<string>,
  now: Date = new Date(),
): string {
  const existing = new Set(Array.from(existingOrderNumbers, (n) => n.toUpperCase()));
  const prefix = generateClientOrderNumber(0, now).slice(0, 9); // "PKYYMMDD-"

  let maxTodaySeq = 1000;
  for (const num of existing) {
    if (num.startsWith(prefix)) {
      const parsed = Number.parseInt(num.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxTodaySeq) {
        maxTodaySeq = parsed;
      }
    }
  }

  for (let attempt = 0; attempt < 25; attempt++) {
    const candidateSeq =
      attempt === 0 ? maxTodaySeq + 1 : 1000 + Math.floor(Math.random() * 9000);
    const candidate = generateClientOrderNumber(candidateSeq, now);
    if (!existing.has(candidate.toUpperCase())) {
      return candidate;
    }
  }

  const suffix = String(Date.now() % 10000).padStart(4, "0");
  return `${prefix}${suffix}`;
}

/** Formats an ISO timestamp for 80mm receipts & KOT headers in IST. */
export function formatISTReceiptDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: STORE_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function formatISTShortTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: STORE_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}
