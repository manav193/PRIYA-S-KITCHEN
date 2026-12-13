"use client";

import { useState } from "react";
import Image from "next/image";
import type { MenuItem } from "@/types/database";
import { useCart } from "@/context/CartContext";
import { cn, formatINR } from "@/lib/format";
import VegMark from "@/components/ui/VegMark";
import SpiceTag from "@/components/ui/SpiceTag";
import AddToCart from "@/components/ui/AddToCart";

/**
 * Chef's Signature card used on the Home page, supporting Single / Full / Family
 * portion picking right before adding to cart.
 */
export default function SignatureDishCard({ dish }: { dish: MenuItem }) {
  const variants = dish.variants?.length
    ? dish.variants
    : [{ label: "Standard", price: dish.price }];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const { getVariantQuantity, isHydrated } = useCart();

  const activeVariant = variants[selectedIdx] ?? variants[0];
  const hasMultiplePortions = variants.length > 1;

  return (
    <article className="group flex flex-col border border-line bg-card transition-colors duration-300 hover:border-line-strong">
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-line bg-sand">
        <Image
          src={dish.image_url}
          alt={dish.name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
        />
        <span className="absolute left-3 top-3 border border-line bg-cream/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-brass">
          Signature
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <VegMark isVeg={dish.is_veg} />
            <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-subtle">
              {dish.category}
            </span>
          </div>
          <SpiceTag level={dish.spice_level} />
        </div>

        <h3 className="mt-3 font-serif text-2xl font-medium text-ink">{dish.name}</h3>

        <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{dish.description}</p>

        {hasMultiplePortions && (
          <div
            className="mt-4 flex flex-wrap gap-1.5"
            role="radiogroup"
            aria-label={`Select portion for ${dish.name}`}
          >
            {variants.map((v, idx) => {
              const active = idx === selectedIdx;
              const qtyInBag = isHydrated ? getVariantQuantity(dish.id, v.label) : 0;
              return (
                <button
                  key={v.label}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedIdx(idx)}
                  className={cn(
                    "inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition-colors",
                    active
                      ? "border-brass bg-brass-tint font-semibold text-ink"
                      : "border-line-strong bg-cream/50 text-muted hover:border-ink hover:text-ink",
                  )}
                >
                  <span>{v.label}</span>
                  <span className="tabular-nums text-subtle">{formatINR(v.price)}</span>
                  {qtyInBag > 0 && (
                    <span className="ml-0.5 bg-brass px-1 text-[9px] font-bold text-white">
                      {qtyInBag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-line pt-4">
          <div>
            <span className="font-serif text-2xl font-medium tabular-nums text-ink">
              {formatINR(activeVariant.price)}
            </span>
            {activeVariant.label !== "Standard" && (
              <span className="ml-1.5 text-[11px] uppercase tracking-[0.14em] text-subtle">
                / {activeVariant.label}
              </span>
            )}
          </div>
          <AddToCart item={dish} selectedVariant={activeVariant} size="sm" />
        </div>
      </div>
    </article>
  );
}
