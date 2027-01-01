import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  calculatePosTotals,
  consolidateReceiptItems,
  formatElapsedDuration,
  formatISTReceiptDateTime,
  formatISTShortTime,
  generateClientOrderNumber,
  generateUniquePosOrderNumber,
} from "@/lib/posMath";
import { safeRandomUUID } from "@/lib/uuid";
import { normalizeOrderRow, normalizeSettingsRow, normalizeTableRow } from "@/lib/normalizers";
import type { OrderItem, RestaurantTable } from "@/types/database";

const UUID_V4_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

test("POS billing math computes subtotal, clamped discount, split CGST/SGST, packaging & rounded grand total", () => {
  const totals = calculatePosTotals({
    items: [
      { price: 299, qty: 2 }, // 598
      { price: 150, qty: 1 }, // 150 -> subtotal 748
    ],
    discount: 48, // taxable 700
    gstPercent: 5, // CGST 17.5, SGST 17.5
    packagingFee: 20, // 700 + 35 + 20 = 755
  });

  assert.equal(totals.subtotal, 748);
  assert.equal(totals.discount, 48);
  assert.equal(totals.taxableAmount, 700);
  assert.equal(totals.cgst, 17.5);
  assert.equal(totals.sgst, 17.5);
  assert.equal(totals.packagingFee, 20);
  assert.equal(totals.grandTotal, 755);

  // Discount cannot exceed subtotal
  const clamped = calculatePosTotals({
    items: [{ price: 200, qty: 1 }],
    discount: 500,
    gstPercent: 5,
    packagingFee: 0,
  });
  assert.equal(clamped.discount, 200);
  assert.equal(clamped.taxableAmount, 0);
  assert.equal(clamped.cgst, 0);
  assert.equal(clamped.sgst, 0);
  assert.equal(clamped.grandTotal, 0);
});

test("consolidateReceiptItems merges repeated dishes across multiple KOT batches by dish + portion + rate", () => {
  const items: OrderItem[] = [
    {
      line_id: "l1",
      item_id: "biryani-1",
      name: "Chicken Dum Biryani",
      variant_label: "Full",
      price: 340,
      qty: 1,
      notes: "Less spicy",
      kot_batch: 1,
      added_at: "2026-12-14T10:00:00Z",
    },
    {
      line_id: "l2",
      item_id: "biryani-1",
      name: "Chicken Dum Biryani",
      variant_label: "Full",
      price: 340,
      qty: 2,
      notes: "Extra salan",
      kot_batch: 2,
      added_at: "2026-12-14T10:15:00Z",
    },
    {
      line_id: "l3",
      item_id: "biryani-1",
      name: "Chicken Dum Biryani",
      variant_label: "Single",
      price: 210,
      qty: 1,
      notes: "",
      kot_batch: 2,
      added_at: "2026-12-14T10:15:00Z",
    },
  ];

  const lines = consolidateReceiptItems(items);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].qty, 3);
  assert.equal(lines[0].amount, 1020);
  assert.equal(lines[1].variant_label, "Single");
  assert.equal(lines[1].qty, 1);
  assert.equal(lines[1].amount, 210);
});

test("generateUniquePosOrderNumber stays collision-free even past 200+ existing orders", () => {
  const fixedDate = new Date("2026-12-14T08:30:00Z"); // 2:00 PM IST on 14 Dec 2026
  const existing: string[] = [];
  for (let i = 0; i < 250; i++) {
    existing.push(generateClientOrderNumber(1001 + i, fixedDate));
  }

  const nextNum = generateUniquePosOrderNumber(existing, fixedDate);
  assert.match(nextNum, /^PK261214-\d{4}$/);
  assert.equal(existing.includes(nextNum), false);
  assert.equal(nextNum, "PK261214-1251");
});

test("POS elapsed dining duration & IST receipt timestamps format reliably", () => {
  const baseMs = new Date("2026-12-14T10:00:00Z").getTime();
  assert.equal(formatElapsedDuration(null, baseMs), "Just seated");
  assert.equal(formatElapsedDuration("2026-12-14T10:00:00Z", baseMs + 30_000), "Just seated");
  assert.equal(formatElapsedDuration("2026-12-14T10:00:00Z", baseMs + 24 * 60_000), "24m");
  assert.equal(formatElapsedDuration("2026-12-14T10:00:00Z", baseMs + 72 * 60_000), "1h 12m");
  assert.equal(formatElapsedDuration("2026-12-14T10:00:00Z", baseMs + 120 * 60_000), "2h");

  const receiptDt = formatISTReceiptDateTime("2026-12-14T07:30:00Z"); // 1:00 PM IST
  assert.match(receiptDt, /14.*Dec.*2026/i);
  assert.match(formatISTShortTime("2026-12-14T07:30:00Z"), /01:00\s*pm/i);
});

test("safeRandomUUID produces valid v4 UUIDs even when crypto.randomUUID is unavailable (older POS tablets / HTTP LAN)", () => {
  const first = safeRandomUUID();
  const second = safeRandomUUID();
  assert.match(first, UUID_V4_RE);
  assert.match(second, UUID_V4_RE);
  assert.notEqual(first, second);

  // Simulate older WebView / non-HTTPS LAN where crypto.randomUUID is undefined
  const originalCrypto = globalThis.crypto;
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: {
      getRandomValues: (arr: Uint8Array) => originalCrypto.getRandomValues(arr),
    },
  });
  try {
    const fallbackId = safeRandomUUID();
    assert.match(fallbackId, UUID_V4_RE);
  } finally {
    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: originalCrypto,
    });
  }
});

test("normalizers handle numeric strings and missing optional fields safely for POS & Supabase rows", () => {
  const order = normalizeOrderRow({
    id: "ord-1",
    order_number: "PK261214-1001",
    order_type: "dine_in",
    subtotal: "450.50",
    cgst: "11.26",
    sgst: "11.26",
    grand_total: "473",
    kot_count: "2",
    items: [{ name: "Mutton Biryani", price: "380", qty: "1", kot_batch: "2" }],
  });
  assert.equal(order.subtotal, 450.5);
  assert.equal(order.grand_total, 473);
  assert.equal(order.kot_count, 2);
  assert.equal(order.items[0].price, 380);
  assert.equal(order.items[0].kot_batch, 2);

  const table = normalizeTableRow({
    id: "t-1",
    table_name: "Table 1",
    capacity: "4" as unknown as number,
    zone: "Invalid Zone" as RestaurantTable["zone"],
    status: "available",
    current_order_id: null,
    occupied_since: null,
    created_at: "2026-12-14T00:00:00Z",
  });
  assert.equal(table.capacity, 4);
  assert.equal(table.zone, "Main Dining");

  const settings = normalizeSettingsRow({ lat: "17.3688", lng: "78.5247", gst_percent: "5" });
  assert.equal(settings.lat, 17.3688);
  assert.equal(settings.gst_percent, 5);
});

test("POS & Soundbox readiness guards are wired in AdminContext, PosWorkspaceClient, and ThermalBillModal", () => {
  const root = process.cwd();
  const adminCtx = fs.readFileSync(path.join(root, "src/context/AdminContext.tsx"), "utf8");
  const posWorkspace = fs.readFileSync(
    path.join(root, "src/components/pos/PosWorkspaceClient.tsx"),
    "utf8",
  );
  const thermalModal = fs.readFileSync(
    path.join(root, "src/components/pos/ThermalBillModal.tsx"),
    "utf8",
  );

  // Audio/soundbox autoplay unlock & awaited resume
  assert.match(adminCtx, /addEventListener\("pointerdown", unlockAudio/);
  assert.match(adminCtx, /await ctx\.resume\(\)/);
  // Multi-terminal floor sync on restaurant_tables
  assert.match(adminCtx, /table:\s*"restaurant_tables"/);
  // PrintPortal mutual exclusion between KOT slip and 80mm Bill
  assert.match(posWorkspace, /setBillModalOrderId\(null\);\s*setKotSlip\(slip\)/);
  assert.match(posWorkspace, /setKotSlip\(null\);\s*setBillModalOrderId\(ord\.id\)/);
  // ThermalBillModal must not reset payment mode on 10s polling object refresh
  assert.match(thermalModal, /\[orderId, orderGrandTotal\]/);
});
