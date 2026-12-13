"use client";

import { Minus, Plus } from "lucide-react";
import type { MenuItem, MenuVariant } from "@/types/database";
import { makeCartLineKey, useCart } from "@/context/CartContext";
import { cn } from "@/lib/format";

interface AddToCartProps {
  item: MenuItem;
  selectedVariant?: MenuVariant;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Portion-aware "Add" button that transitions into a `[- 1 +]` stepper for the
 * currently selected portion (`Single`, `Full`, `Family`, or `Standard`).
 */
export default function AddToCart({
  item,
  selectedVariant,
  size = "md",
  className,
}: AddToCartProps) {
  const { getVariantQuantity, addItem, increment, decrement, isHydrated } = useCart();

  const variant = selectedVariant ?? item.variants?.[0] ?? { label: "Standard", price: item.price };
  const lineKey = makeCartLineKey(item.id, variant.label);
  const qty = isHydrated ? getVariantQuantity(item.id, variant.label) : 0;

  const h = size === "sm" ? "h-9" : "h-10";
  const w = size === "sm" ? "w-[96px]" : "w-[108px]";

  if (!item.is_available) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center border border-line bg-cream text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle",
          h,
          w,
          className,
        )}
      >
        Sold out
      </span>
    );
  }

  const portionSuffix = variant.label !== "Standard" ? ` (${variant.label})` : "";

  if (qty === 0) {
    return (
      <button
        type="button"
        onClick={() => addItem(item, variant)}
        className={cn(
          "inline-flex items-center justify-center gap-1.5 border border-ink bg-card text-[11px] font-semibold uppercase tracking-[0.18em] text-ink transition-colors duration-200 hover:bg-ink hover:text-cream",
          h,
          w,
          className,
        )}
        aria-label={`Add ${item.name}${portionSuffix} to your order`}
      >
        Add
        <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      </button>
    );
  }

  return (
    <div
      className={cn("inline-flex items-stretch bg-ink text-cream", h, w, className)}
      role="group"
      aria-label={`${item.name}${portionSuffix} quantity`}
    >
      <button
        type="button"
        onClick={() => decrement(lineKey)}
        className="flex flex-1 items-center justify-center transition-colors hover:bg-brass"
        aria-label={`Remove one ${item.name}${portionSuffix}`}
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
      <span
        className="flex min-w-7 items-center justify-center text-sm font-semibold tabular-nums"
        aria-live="polite"
      >
        {qty}
      </span>
      <button
        type="button"
        onClick={() => increment(lineKey)}
        className="flex flex-1 items-center justify-center transition-colors hover:bg-brass"
        aria-label={`Add one more ${item.name}${portionSuffix}`}
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
    </div>
  );
}
