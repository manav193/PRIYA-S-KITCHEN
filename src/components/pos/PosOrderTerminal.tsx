"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  ChefHat,
  Clock,
  MessageSquareText,
  Minus,
  Percent,
  Plus,
  Printer,
  ReceiptText,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuItem,
  type MenuVariant,
  type Order,
  type OrderItem,
  type RestaurantTable,
} from "@/types/database";
import { useAdmin, type DraftKotLine, type FiredKotResult } from "@/context/AdminContext";
import {
  calculatePosTotals,
  formatElapsedDuration,
  formatISTShortTime,
} from "@/lib/posMath";
import { cn, formatINR, formatINRPrecise } from "@/lib/format";
import { safeRandomUUID } from "@/lib/uuid";
import VegMark from "@/components/ui/VegMark";
import type { KotSlipData } from "./KotSlipModal";

const POS_NOTE_PRESETS = [
  "Less spicy",
  "Extra spicy",
  "Extra onion",
  "Extra salan",
  "Less oil",
] as const;

export default function PosOrderTerminal({
  mode,
  table,
  activeOrder,
  nowMs,
  onBackToFloor,
  onOpenShiftModal,
  onShowKotSlip,
  onOpenBillModal,
}: {
  mode: "dine_in" | "takeaway";
  table: RestaurantTable | null;
  activeOrder: Order | null;
  nowMs: number;
  onBackToFloor: () => void;
  onOpenShiftModal: () => void;
  onShowKotSlip: (slip: KotSlipData, orderId: string) => void;
  onOpenBillModal: (order: Order) => void;
}) {
  const {
    settings,
    menuItems,
    isBusy,
    firePosKot,
    applyPosOrderDiscount,
    updatePosOrderGuest,
    adjustFiredPosLine,
    markPosTableBilled,
  } = useAdmin();

  // Menu filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [category, setCategory] = useState<"All" | MenuCategory>("All");
  const [vegOnly, setVegOnly] = useState(false);

  // Guest metadata
  const [guestName, setGuestName] = useState(
    activeOrder?.customer_name ??
      (mode === "takeaway" ? "Walk-in Counter" : "Walk-in Guests"),
  );
  const [guestPhone, setGuestPhone] = useState(activeOrder?.customer_phone ?? "");
  const [includeTakeawayPkg, setIncludeTakeawayPkg] = useState(mode === "takeaway");

  // Draft KOT lines (unfired new items)
  const [draftLines, setDraftLines] = useState<DraftKotLine[]>([]);
  const [openNoteLineId, setOpenNoteLineId] = useState<string | null>(null);

  // Discount popover state
  const [showDiscountEditor, setShowDiscountEditor] = useState(false);
  const [discountType, setDiscountType] = useState<"flat" | "percent">("flat");
  const [discountInput, setDiscountInput] = useState<string>(
    activeOrder?.discount ? String(activeOrder.discount) : "",
  );
  const [unfiredBillWarning, setUnfiredBillWarning] = useState(false);

  /* ------------------------------------------------------------------ */
  /* Fast Menu Filtering                                                */
  /* ------------------------------------------------------------------ */
  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (vegOnly && !item.is_veg) return false;
      if (category !== "All" && item.category !== category) return false;
      if (q) {
        const hay = `${item.name} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menuItems, searchQuery, category, vegOnly]);

  /* ------------------------------------------------------------------ */
  /* Draft KOT Helpers                                                  */
  /* ------------------------------------------------------------------ */
  const addDishToDraft = (dish: MenuItem, chosenVariant?: MenuVariant) => {
    if (!dish.is_available) return;
    const variant =
      chosenVariant ?? dish.variants?.[0] ?? { label: "Standard", price: dish.price };

    setUnfiredBillWarning(false);
    setDraftLines((prev) => {
      const match = prev.find(
        (l) =>
          l.item_id === dish.id &&
          l.variant_label === variant.label &&
          l.notes.trim() === "",
      );
      if (match) {
        return prev.map((l) =>
          l.line_id === match.line_id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [
        ...prev,
        {
          line_id: safeRandomUUID(),
          item_id: dish.id,
          name: dish.name,
          variant_label: variant.label,
          price: variant.price,
          qty: 1,
          notes: "",
          is_veg: dish.is_veg,
        },
      ];
    });
  };

  const updateDraftQty = (lineId: string, delta: number) => {
    setDraftLines((prev) =>
      prev.flatMap((l) => {
        if (l.line_id !== lineId) return [l];
        const next = l.qty + delta;
        return next > 0 ? [{ ...l, qty: next }] : [];
      }),
    );
  };

  const updateDraftNote = (lineId: string, notes: string) => {
    setDraftLines((prev) =>
      prev.map((l) => (l.line_id === lineId ? { ...l, notes: notes.slice(0, 120) } : l)),
    );
  };

  const toggleDraftPresetNote = (line: DraftKotLine, preset: string) => {
    const parts = line.notes
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = parts.some((p) => p.toLowerCase() === preset.toLowerCase());
    const next = exists
      ? parts.filter((p) => p.toLowerCase() !== preset.toLowerCase()).join(", ")
      : [...parts, preset].join(", ");
    updateDraftNote(line.line_id, next);
  };

  /* ------------------------------------------------------------------ */
  /* Group Already Fired Items by KOT Batch                             */
  /* ------------------------------------------------------------------ */
  const firedBatches = useMemo(() => {
    if (!activeOrder) return [];
    const map = new Map<number, OrderItem[]>();
    for (const item of activeOrder.items) {
      const list = map.get(item.kot_batch) ?? [];
      list.push(item);
      map.set(item.kot_batch, list);
    }
    return [...map.entries()]
      .sort(([a], [b]) => b - a)
      .map(([batchNo, items]) => ({
        batchNo,
        firedAt: items[0]?.added_at ?? activeOrder.created_at,
        items,
      }));
  }, [activeOrder]);

  const nextKotNumber = useMemo(() => {
    if (!activeOrder) return 1;
    const maxBatch = activeOrder.items.reduce(
      (max, i) => Math.max(max, i.kot_batch),
      activeOrder.kot_count,
    );
    return maxBatch + 1;
  }, [activeOrder]);

  /* ------------------------------------------------------------------ */
  /* Live Totals (Fired + Combined Preview)                             */
  /* ------------------------------------------------------------------ */
  const combinedPreviewTotals = useMemo(() => {
    const allItems = [...(activeOrder?.items ?? []), ...draftLines];
    const pkg =
      mode === "takeaway" && includeTakeawayPkg
        ? settings.packaging_fee
        : activeOrder?.packaging_fee ?? 0;
    return calculatePosTotals({
      items: allItems,
      discount: activeOrder?.discount ?? 0,
      gstPercent: settings.gst_percent,
      packagingFee: pkg,
    });
  }, [activeOrder, draftLines, mode, includeTakeawayPkg, settings]);

  /* ------------------------------------------------------------------ */
  /* KOT Dispatch, Discount & Billing Handlers                          */
  /* ------------------------------------------------------------------ */
  const handleSendKot = async (options?: {
    suppressKotModal?: boolean;
  }): Promise<FiredKotResult | null> => {
    const result = await firePosKot({
      orderType: mode,
      tableId: mode === "dine_in" ? table?.id ?? null : null,
      existingOrderId: activeOrder?.id ?? null,
      customerName: guestName,
      customerPhone: guestPhone,
      draftLines,
      includePackaging: mode === "takeaway" && includeTakeawayPkg,
    });

    if (result) {
      setDraftLines([]);
      setOpenNoteLineId(null);
      setUnfiredBillWarning(false);
      if (!options?.suppressKotModal) {
        onShowKotSlip(
          {
            orderNumber: result.order.order_number,
            tableName: result.tableName,
            zoneLabel: table?.zone ?? (mode === "takeaway" ? "Express Takeaway" : undefined),
            customerName: result.order.customer_name,
            kotBatch: result.kotBatch,
            firedAt: result.firedAt,
            items: result.firedItems,
          },
          result.order.id,
        );
      }
    }
    return result;
  };

  const handleApplyDiscountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    const val = Math.max(0, Number(discountInput) || 0);
    const computedFlat =
      discountType === "percent"
        ? Math.round((activeOrder.subtotal * Math.min(100, val)) / 100)
        : val;
    await applyPosOrderDiscount(activeOrder.id, computedFlat);
    setShowDiscountEditor(false);
  };

  const handleGenerateAndPrintBill = async () => {
    if (draftLines.length > 0) {
      setUnfiredBillWarning(true);
      return;
    }
    if (!activeOrder || activeOrder.items.length === 0) return;
    const billedOrder = await markPosTableBilled(activeOrder.id, activeOrder);
    if (billedOrder) {
      onOpenBillModal(billedOrder);
    }
  };

  const handleFireDraftAndBill = async () => {
    const fired = await handleSendKot({ suppressKotModal: true });
    if (fired) {
      const billed = await markPosTableBilled(fired.order.id, fired.order);
      onOpenBillModal(billed ?? fired.order);
    }
  };

  const titleLabel =
    mode === "takeaway" ? "Walk-in Takeaway Counter" : table?.table_name ?? "Table";

  return (
    <div className="space-y-4">
      {/* ================================================================ */}
      {/* Top Terminal Action Bar                                          */}
      {/* ================================================================ */}
      <div className="flex flex-col justify-between gap-3 border border-line bg-card p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToFloor}
            className="inline-flex h-9 items-center gap-1.5 border border-line px-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink hover:border-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Floor Plan
          </button>

          <div className="flex items-center gap-2.5">
            <h2 className="font-serif text-2xl font-semibold text-ink">{titleLabel}</h2>
            {table && (
              <span className="border border-line bg-cream px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                {table.zone} &middot; {table.capacity} Seats
              </span>
            )}
            {table?.occupied_since && (
              <span className="inline-flex items-center gap-1 border border-brass/30 bg-brass-tint px-2.5 py-0.5 text-[11px] font-semibold text-brass">
                <Clock className="h-3 w-3" />
                {formatElapsedDuration(table.occupied_since, nowMs)}
              </span>
            )}
            {activeOrder && (
              <span className="font-mono text-xs font-semibold text-muted">
                {activeOrder.order_number}
              </span>
            )}
          </div>
        </div>

        {/* Guest Name + Shift Table + Discount */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            onBlur={() => {
              if (activeOrder) updatePosOrderGuest(activeOrder.id, guestName, guestPhone);
            }}
            placeholder="Guest / Table Note"
            aria-label="Guest or party name"
            className="field h-9 w-40 text-xs"
          />
          <input
            type="tel"
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
            onBlur={() => {
              if (activeOrder) updatePosOrderGuest(activeOrder.id, guestName, guestPhone);
            }}
            placeholder="Mobile (optional)"
            aria-label="Guest mobile number"
            className="field h-9 w-36 text-xs"
          />

          {mode === "dine_in" && table && activeOrder && (
            <button
              type="button"
              onClick={onOpenShiftModal}
              className="inline-flex h-9 items-center gap-1.5 border border-line bg-cream px-3 text-[11px] font-semibold uppercase tracking-[0.13em] text-ink hover:border-ink"
            >
              <ArrowRightLeft className="h-3.5 w-3.5 text-brass" />
              Shift Table
            </button>
          )}

          {activeOrder && (
            <button
              type="button"
              onClick={() => setShowDiscountEditor((v) => !v)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 border px-3 text-[11px] font-semibold uppercase tracking-[0.13em]",
                activeOrder.discount > 0
                  ? "border-emerald-700/40 bg-emerald-950/[0.06] text-emerald-900"
                  : "border-line bg-cream text-ink hover:border-ink",
              )}
            >
              <Percent className="h-3.5 w-3.5 text-brass" />
              {activeOrder.discount > 0
                ? `Discount ₹${activeOrder.discount}`
                : "Apply Discount"}
            </button>
          )}
        </div>
      </div>

      {/* Inline Discount Bar */}
      {showDiscountEditor && activeOrder && (
        <form
          onSubmit={handleApplyDiscountSubmit}
          className="flex flex-wrap items-center justify-between gap-3 border border-brass/35 bg-brass-tint p-3.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
              Bill Discount:
            </span>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as "flat" | "percent")}
              className="field h-9 w-36 text-xs"
            >
              <option value="flat">Flat Amount (₹)</option>
              <option value="percent">Percentage (%)</option>
            </select>
            <input
              type="number"
              min={0}
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              placeholder={discountType === "percent" ? "e.g. 10" : "e.g. 50"}
              className="field h-9 w-28 text-xs tabular-nums"
            />
          </div>
          <div className="flex items-center gap-2">
            {activeOrder.discount > 0 && (
              <button
                type="button"
                onClick={async () => {
                  setDiscountInput("");
                  await applyPosOrderDiscount(activeOrder.id, 0);
                  setShowDiscountEditor(false);
                }}
                className="text-xs font-semibold text-red-800 underline"
              >
                Remove Discount
              </button>
            )}
            <button type="submit" className="btn btn-primary h-9 px-4 text-[11px]">
              Save Discount
            </button>
          </div>
        </form>
      )}

      {/* ================================================================ */}
      {/* Split-Screen POS Workspace                                       */}
      {/* ================================================================ */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* LEFT PANE: Fast Menu Selector (7 cols) */}
        <section className="border border-line bg-card lg:col-span-7">
          {/* Search + Pure Veg Filter */}
          <div className="border-b border-line p-3.5">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
                  strokeWidth={1.75}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Quick search 90 dishes (biryani, 65, pulao, roti, curry)..."
                  className="field h-10 pl-9 pr-8 text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-subtle hover:text-ink"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={vegOnly}
                onClick={() => setVegOnly((v) => !v)}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-2 border px-3.5 text-xs font-semibold uppercase tracking-[0.14em]",
                  vegOnly
                    ? "border-veg bg-veg/[0.08] text-ink"
                    : "border-line-strong bg-cream/60 text-muted hover:text-ink",
                )}
              >
                <VegMark isVeg size={13} />
                Veg Only
              </button>
            </div>

            {/* Category Pills */}
            <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pt-0.5">
              <button
                type="button"
                onClick={() => setCategory("All")}
                className={cn(
                  "h-8 shrink-0 px-3 text-[11px] font-semibold uppercase tracking-[0.14em]",
                  category === "All"
                    ? "bg-ink text-cream"
                    : "bg-cream text-muted hover:text-ink",
                )}
              >
                All ({menuItems.length})
              </button>
              {MENU_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={cn(
                    "h-8 shrink-0 whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-[0.14em]",
                    category === cat
                      ? "bg-ink text-cream"
                      : "bg-cream text-muted hover:text-ink",
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Fast Dish Tap Grid */}
          <div className="max-h-[68vh] overflow-y-auto p-3.5">
            {filteredDishes.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted">
                No dishes match your search.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {filteredDishes.map((dish) => {
                  const variants =
                    dish.variants && dish.variants.length > 0
                      ? dish.variants
                      : [{ label: "Standard", price: dish.price }];
                  const multi = variants.length > 1;
                  const disabled = !dish.is_available;

                  return (
                    <div
                      key={dish.id}
                      className={cn(
                        "flex flex-col justify-between border p-3 transition-colors",
                        disabled
                          ? "border-line bg-cream/50 opacity-55"
                          : "border-line bg-card hover:border-line-strong",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <VegMark isVeg={dish.is_veg} size={13} className="mt-1" />
                          <div>
                            <h3 className="text-[13.5px] font-semibold leading-snug text-ink">
                              {dish.name}
                            </h3>
                            <p className="text-[10.5px] uppercase tracking-[0.12em] text-subtle">
                              {dish.category}
                            </p>
                          </div>
                        </div>
                        {disabled && (
                          <span className="shrink-0 border border-red-900/30 bg-red-950/[0.05] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase text-red-900">
                            Out of Stock
                          </span>
                        )}
                      </div>

                      {/* 1-Tap Portion Buttons */}
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {multi ? (
                          variants.map((v) => (
                            <button
                              key={v.label}
                              type="button"
                              disabled={disabled}
                              onClick={() => addDishToDraft(dish, v)}
                              className="inline-flex flex-1 items-center justify-between gap-1.5 border border-line-strong bg-cream/70 px-2.5 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brass hover:bg-brass-tint disabled:cursor-not-allowed"
                            >
                              <span className="font-semibold">{v.label}</span>
                              <span className="tabular-nums text-brass">
                                {formatINR(v.price)}
                              </span>
                            </button>
                          ))
                        ) : (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => addDishToDraft(dish, variants[0])}
                            className="inline-flex w-full items-center justify-between border border-line-strong bg-cream/70 px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brass hover:bg-brass-tint disabled:cursor-not-allowed"
                          >
                            <span>
                              Add{" "}
                              {variants[0].label !== "Standard"
                                ? `(${variants[0].label})`
                                : "to KOT"}
                            </span>
                            <span className="tabular-nums text-brass">
                              {formatINR(variants[0].price)}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANE: Running Bill & Multi-Batch KOT Queue (5 cols) */}
        <section className="flex flex-col border border-line bg-card lg:col-span-5">
          {/* 1. Unfired New Items (Draft KOT) */}
          <div className="border-b border-line p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="h-4 w-4 text-brass" strokeWidth={1.75} />
                <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-ink">
                  Draft KOT #{nextKotNumber} (Unfired)
                </h3>
              </div>
              {draftLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftLines([])}
                  className="text-[11px] font-semibold text-subtle underline hover:text-ink"
                >
                  Clear Draft
                </button>
              )}
            </div>

            {draftLines.length === 0 ? (
              <p className="mt-3 border border-dashed border-line-strong bg-cream/50 px-3 py-4 text-center text-xs text-muted">
                Tap dishes on the left to queue items for{" "}
                <strong>KOT #{nextKotNumber}</strong>.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {draftLines.map((line) => {
                  const noteOpen = openNoteLineId === line.line_id;
                  return (
                    <li key={line.line_id} className="py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink">
                            {line.name}
                            {line.variant_label !== "Standard" && (
                              <span className="ml-1.5 border border-brass/30 bg-brass-tint px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brass">
                                {line.variant_label}
                              </span>
                            )}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                            <span className="tabular-nums">
                              {formatINR(line.price * line.qty)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setOpenNoteLineId(noteOpen ? null : line.line_id)
                              }
                              className="inline-flex items-center gap-1 text-[11px] text-brass hover:underline"
                            >
                              <MessageSquareText className="h-3 w-3" />
                              {line.notes ? "Edit note" : "+ Kitchen note"}
                            </button>
                          </div>
                          {!noteOpen && line.notes && (
                            <p className="mt-1 text-[11px] italic text-muted">
                              Note: {line.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <div className="inline-flex h-7 items-stretch border border-ink bg-ink text-cream">
                            <button
                              type="button"
                              onClick={() => updateDraftQty(line.line_id, -1)}
                              className="px-2 hover:bg-brass"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="flex min-w-6 items-center justify-center text-xs font-semibold tabular-nums">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateDraftQty(line.line_id, 1)}
                              className="px-2 hover:bg-brass"
                              aria-label="Increase quantity"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftLines((p) =>
                                p.filter((x) => x.line_id !== line.line_id),
                              )
                            }
                            className="inline-flex h-7 w-7 items-center justify-center text-subtle hover:text-red-800"
                            aria-label="Remove draft item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {noteOpen && (
                        <div className="mt-2 space-y-1.5 border border-line bg-cream/70 p-2">
                          <input
                            type="text"
                            value={line.notes}
                            onChange={(e) => updateDraftNote(line.line_id, e.target.value)}
                            placeholder='Kitchen instruction (e.g. "Less spicy")'
                            className="w-full border border-line-strong bg-card px-2 py-1 text-xs"
                          />
                          <div className="flex flex-wrap gap-1">
                            {POS_NOTE_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => toggleDraftPresetNote(line, preset)}
                                className="border border-line-strong bg-card px-2 py-0.5 text-[10px] font-medium text-muted hover:border-ink hover:text-ink"
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              disabled={draftLines.length === 0 || isBusy}
              onClick={() => void handleSendKot()}
              className="btn btn-brass mt-3.5 h-10 w-full text-[11px]"
            >
              <ChefHat className="h-4 w-4" />
              {isBusy
                ? "Dispatching KOT..."
                : `Send KOT #${nextKotNumber} to Kitchen (${draftLines.reduce((s, l) => s + l.qty, 0)} items)`}
            </button>
          </div>

          {/* 2. Already Fired KOT Batches */}
          <div className="max-h-[34vh] flex-1 overflow-y-auto border-b border-line p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">
              Fired Kitchen Batches ({firedBatches.length})
            </p>

            {firedBatches.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                No KOT batches fired for this order yet.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {firedBatches.map((batch) => (
                  <div
                    key={batch.batchNo}
                    className="border border-line bg-cream/55 p-3"
                  >
                    <div className="flex items-center justify-between border-b border-line pb-2">
                      <span className="text-xs font-bold uppercase tracking-[0.14em] text-ink">
                        KOT #{batch.batchNo}{" "}
                        <span className="font-normal text-muted">
                          &middot; {formatISTShortTime(batch.firedAt)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          activeOrder &&
                          onShowKotSlip(
                            {
                              orderNumber: activeOrder.order_number,
                              tableName: titleLabel,
                              zoneLabel: table?.zone,
                              customerName: activeOrder.customer_name,
                              kotBatch: batch.batchNo,
                              firedAt: batch.firedAt,
                              items: batch.items,
                            },
                            activeOrder.id,
                          )
                        }
                        className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-brass hover:underline"
                      >
                        <Printer className="h-3 w-3" />
                        Reprint KOT
                      </button>
                    </div>

                    <ul className="mt-2 space-y-2">
                      {batch.items.map((item) => (
                        <li
                          key={item.line_id}
                          className="flex items-start justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-medium text-ink">
                              {item.qty} &times; {item.name}
                              {item.variant_label !== "Standard"
                                ? ` [${item.variant_label}]`
                                : ""}
                            </p>
                            {item.notes && (
                              <p className="text-[11px] italic text-muted">
                                Note: {item.notes}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold tabular-nums text-ink">
                              {formatINR(item.price * item.qty)}
                            </span>
                            {activeOrder && (
                              <button
                                type="button"
                                disabled={isBusy}
                                title="Void 1 unit from fired KOT"
                                onClick={() =>
                                  adjustFiredPosLine(activeOrder.id, item.line_id, -1)
                                }
                                className="inline-flex h-6 w-6 items-center justify-center border border-line bg-card text-subtle hover:border-red-800 hover:text-red-800 disabled:cursor-not-allowed disabled:opacity-40"
                                aria-label={`Void one ${item.name}`}
                              >
                                <Minus className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Running Bill Totals & Generate 80mm Bill CTA */}
          <div className="bg-cream/80 p-4">
            {mode === "takeaway" && (
              <label className="mb-3 flex items-center justify-between border border-line bg-card px-3 py-2 text-xs">
                <span className="font-medium text-ink">
                  Include Takeaway Packaging ({formatINR(settings.packaging_fee)})
                </span>
                <input
                  type="checkbox"
                  checked={includeTakeawayPkg}
                  onChange={(e) => setIncludeTakeawayPkg(e.target.checked)}
                  className="h-4 w-4 accent-brass"
                />
              </label>
            )}

            <dl className="space-y-1 text-xs text-muted">
              <div className="flex justify-between">
                <dt>
                  Subtotal{" "}
                  {draftLines.length > 0 && (
                    <span className="text-[10.5px] text-brass">(incl. draft)</span>
                  )}
                </dt>
                <dd className="font-medium tabular-nums text-ink">
                  {formatINRPrecise(combinedPreviewTotals.subtotal)}
                </dd>
              </div>
              {combinedPreviewTotals.discount > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <dt>Discount</dt>
                  <dd className="font-semibold tabular-nums">
                    &minus;{formatINRPrecise(combinedPreviewTotals.discount)}
                  </dd>
                </div>
              )}
              {combinedPreviewTotals.packagingFee > 0 && (
                <div className="flex justify-between">
                  <dt>Packaging</dt>
                  <dd className="tabular-nums">
                    {formatINRPrecise(combinedPreviewTotals.packagingFee)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>
                  CGST ({(settings.gst_percent / 2).toFixed(1)}%) + SGST (
                  {(settings.gst_percent / 2).toFixed(1)}%)
                </dt>
                <dd className="tabular-nums">
                  {formatINRPrecise(
                    combinedPreviewTotals.cgst + combinedPreviewTotals.sgst,
                  )}
                </dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-ink">
                <dt>Grand Total</dt>
                <dd className="font-serif text-2xl tabular-nums">
                  {formatINR(combinedPreviewTotals.grandTotal)}
                </dd>
              </div>
            </dl>

            {/* Unfired Draft Guard */}
            {unfiredBillWarning && draftLines.length > 0 && (
              <div className="mt-3 border border-amber-700/35 bg-amber-500/10 p-3 text-xs text-amber-950">
                <p className="font-semibold">
                  You have {draftLines.length} unfired dish(es) in Draft KOT #{nextKotNumber}.
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleFireDraftAndBill}
                    className="btn btn-brass h-8 flex-1 px-2 text-[10.5px]"
                  >
                    Fire KOT &amp; Print Bill
                  </button>
                  {activeOrder && activeOrder.items.length > 0 && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setDraftLines([]);
                        setUnfiredBillWarning(false);
                        const b = await markPosTableBilled(activeOrder.id, activeOrder);
                        if (b) onOpenBillModal(b);
                      }}
                      className="btn btn-outline h-8 px-2 text-[10.5px]"
                    >
                      Discard Draft
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={(!activeOrder || activeOrder.items.length === 0) && draftLines.length === 0}
              onClick={handleGenerateAndPrintBill}
              className="btn btn-primary mt-3.5 w-full"
            >
              <ReceiptText className="h-4 w-4" />
              Generate &amp; Print 80mm Bill
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
