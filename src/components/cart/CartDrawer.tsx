"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  MessageSquareText,
  Minus,
  Plus,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useCart, type CartLine } from "@/context/CartContext";
import { useActiveCoupons, useSettings, useStoreStatus } from "@/context/SettingsContext";
import { KITCHEN_NOTE_PRESETS } from "@/lib/constants";
import { evaluateCoupon } from "@/lib/coupons";
import { cn, formatINR, formatINRPrecise, telHref } from "@/lib/format";
import VegMark from "@/components/ui/VegMark";

function CartLineRow({ line }: { line: CartLine }) {
  const { increment, decrement, removeItem, setInstructions } = useCart();
  const [editingNote, setEditingNote] = useState(Boolean(line.instructions));

  const togglePreset = (preset: string) => {
    const current = line.instructions.trim();
    if (!current) {
      setInstructions(line.key, preset);
      return;
    }
    const parts = current
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = parts.some((p) => p.toLowerCase() === preset.toLowerCase());
    const next = exists
      ? parts.filter((p) => p.toLowerCase() !== preset.toLowerCase()).join(", ")
      : [...parts, preset].join(", ");
    setInstructions(line.key, next);
  };

  return (
    <li className="py-4 first:pt-2">
      <div className="flex gap-3.5">
        {line.image_url && (
          <div className="relative h-16 w-16 shrink-0 overflow-hidden border border-line bg-sand">
            <Image
              src={line.image_url}
              alt={line.name}
              fill
              sizes="64px"
              className="object-cover"
            />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              <VegMark isVeg={line.is_veg} size={13} className="mt-1" />
              <div>
                <h3 className="text-[14px] font-medium leading-snug text-ink">
                  {line.name}
                  {line.variantLabel !== "Standard" && (
                    <span className="ml-1.5 border border-brass/30 bg-brass-tint px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-brass">
                      {line.variantLabel}
                    </span>
                  )}
                </h3>
                <p className="mt-0.5 text-xs tabular-nums text-muted">
                  {formatINR(line.price)} each
                </p>
              </div>
            </div>
            <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">
              {formatINR(line.price * line.quantity)}
            </p>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setEditingNote((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted transition-colors hover:text-brass"
            >
              <MessageSquareText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {line.instructions
                  ? "Edit kitchen note"
                  : editingNote
                    ? "Hide kitchen note"
                    : "Add kitchen note"}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => removeItem(line.key)}
                className="inline-flex h-8 w-8 items-center justify-center text-subtle transition-colors hover:text-ink"
                aria-label={`Remove ${line.name} from order`}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
              <div
                className="inline-flex h-8 w-[92px] items-stretch border border-ink bg-ink text-cream"
                role="group"
                aria-label={`${line.name} quantity`}
              >
                <button
                  type="button"
                  onClick={() => decrement(line.key)}
                  className="flex flex-1 items-center justify-center transition-colors hover:bg-brass"
                  aria-label={`Decrease ${line.name} quantity`}
                >
                  <Minus className="h-3 w-3" strokeWidth={2} />
                </button>
                <span className="flex min-w-6 items-center justify-center text-xs font-semibold tabular-nums">
                  {line.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => increment(line.key)}
                  className="flex flex-1 items-center justify-center transition-colors hover:bg-brass"
                  aria-label={`Increase ${line.name} quantity`}
                >
                  <Plus className="h-3 w-3" strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>

          {!editingNote && line.instructions && (
            <p className="mt-2 border-l-2 border-brass/50 pl-2.5 text-xs italic text-muted">
              &ldquo;{line.instructions}&rdquo;
            </p>
          )}

          {editingNote && (
            <div className="mt-3 space-y-2 border border-line bg-cream/70 p-2.5">
              <label htmlFor={`note-${line.key}`} className="sr-only">
                Kitchen instructions for {line.name}
              </label>
              <input
                id={`note-${line.key}`}
                type="text"
                value={line.instructions}
                onChange={(e) => setInstructions(line.key, e.target.value)}
                placeholder='e.g. "Less spicy, extra raita"'
                maxLength={140}
                className="w-full border border-line-strong bg-card px-2.5 py-1.5 text-xs text-ink placeholder:text-subtle focus:border-ink focus:outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {KITCHEN_NOTE_PRESETS.map((preset) => {
                  const active = line.instructions
                    .toLowerCase()
                    .split(",")
                    .map((s) => s.trim())
                    .includes(preset.toLowerCase());
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => togglePreset(preset)}
                      className={cn(
                        "border px-2 py-0.5 text-[10px] font-medium tracking-wide transition-colors",
                        active
                          ? "border-brass bg-brass text-white"
                          : "border-line-strong bg-card text-muted hover:border-ink hover:text-ink",
                      )}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export default function CartDrawer() {
  const {
    lines,
    itemCount,
    subtotal,
    appliedCouponCode,
    applyCouponCode,
    isOpen,
    closeCart,
    clearCart,
  } = useCart();
  const settings = useSettings();
  const activeCoupons = useActiveCoupons();
  const status = useStoreStatus();

  const router = useRouter();
  const [promoInput, setPromoInput] = useState("");
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  /* ------------------------------------------------------------------ */
  /* Free Delivery Progress Bar Calculation                             */
  /* ------------------------------------------------------------------ */
  const freeDeliveryThreshold = Math.max(0, settings.free_delivery_above ?? 499);
  const freeDeliveryRemaining = Math.max(0, Math.ceil(freeDeliveryThreshold - subtotal));
  const freeDeliveryUnlocked = freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold;
  const freeDeliveryPct =
    freeDeliveryThreshold > 0
      ? Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100))
      : 100;

  /* ------------------------------------------------------------------ */
  /* Promo Code & Bill Calculation                                      */
  /* ------------------------------------------------------------------ */
  const couponEval = appliedCouponCode
    ? evaluateCoupon(appliedCouponCode, subtotal, activeCoupons)
    : null;
  const discountAmount = couponEval?.valid ? couponEval.discountAmount : 0;
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);

  const gstAmount = (taxableSubtotal * settings.gst_percent) / 100;
  const cgst = gstAmount / 2;
  const sgst = gstAmount / 2;
  const packaging = lines.length > 0 ? settings.packaging_fee : 0;
  const estimatedTotal = taxableSubtotal + gstAmount + packaging;

  const cartVisibleCoupons = activeCoupons.filter((c) => c.show_in_cart);

  const handleApplyPromo = (codeToApply: string) => {
    const clean = codeToApply.trim().toUpperCase();
    if (!clean) {
      setPromoFeedback("Enter a promo code to apply.");
      return;
    }
    const result = evaluateCoupon(clean, subtotal, activeCoupons);
    if (!result.valid) {
      setPromoFeedback(result.reason);
      return;
    }
    applyCouponCode(result.coupon.code);
    setPromoInput("");
    setPromoFeedback(null);
  };

  const isAccepting = status?.isAcceptingOnlineOrders ?? false;
  const statusLoaded = status !== null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      <div
        className="animate-fade-in fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
        onClick={closeCart}
        aria-hidden="true"
      />

      <aside className="animate-drawer-in relative z-10 flex h-full w-full max-w-md flex-col border-l border-line bg-card">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-brass">
              Direct From Dilsukhnagar Kitchen
            </p>
            <h2 id="cart-drawer-title" className="font-serif text-2xl font-medium text-ink">
              Your Order{" "}
              {itemCount > 0 && (
                <span className="font-sans text-xs font-medium text-muted">
                  ({itemCount} {itemCount === 1 ? "item" : "items"})
                </span>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {lines.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-[11px] font-semibold uppercase tracking-[0.14em] text-subtle transition-colors hover:text-ink"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={closeCart}
              className="inline-flex h-9 w-9 items-center justify-center border border-line text-ink transition-colors hover:border-ink"
              aria-label="Close order drawer"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Dynamic Free Delivery Progress Bar */}
        {lines.length > 0 && freeDeliveryThreshold > 0 && (
          <div
            className={cn(
              "border-b border-line px-6 py-3 transition-colors",
              freeDeliveryUnlocked ? "bg-emerald-950/[0.06]" : "bg-brass-tint/70",
            )}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  freeDeliveryUnlocked ? "text-emerald-800" : "text-ink",
                )}
              >
                {freeDeliveryUnlocked ? (
                  <>
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-700 text-white">
                      <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                    <span className="font-semibold">Unlocked! FREE Delivery applied</span>
                  </>
                ) : (
                  <>
                    <Truck className="h-3.5 w-3.5 text-brass" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      Add <strong className="font-semibold text-brass">{formatINR(freeDeliveryRemaining)}</strong>{" "}
                      more for <strong className="font-semibold">FREE Delivery</strong>
                    </span>
                  </>
                )}
              </span>
              <span className="text-[10px] font-semibold tabular-nums text-subtle">
                {freeDeliveryPct}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden bg-line">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  freeDeliveryUnlocked ? "bg-emerald-700" : "bg-brass",
                )}
                style={{ width: `${freeDeliveryPct}%` }}
                aria-hidden="true"
              />
            </div>
          </div>
        )}

        {/* Body */}
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-brass">
              Your Bag Is Empty
            </p>
            <p className="mt-3 font-serif text-3xl text-ink">Nothing on the pass yet.</p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
              Explore our Single, Full &amp; Family Pack Dum Biryanis, Ghee Roast Pulaos, Telangana
              Curries and Wok Starters.
            </p>
            {freeDeliveryThreshold > 0 && (
              <p className="mt-4 border border-brass/25 bg-brass-tint px-3 py-1.5 text-xs text-brass">
                Free Delivery on orders above {formatINR(freeDeliveryThreshold)}
              </p>
            )}
            <Link href="/menu" onClick={closeCart} className="btn btn-primary mt-7">
              Browse the Menu
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6">
              <ul className="divide-y divide-line">
                {lines.map((line) => (
                  <CartLineRow key={line.key} line={line} />
                ))}
              </ul>

              {/* Promo Code Input & Clickable Cart Coupons */}
              <div className="my-5 border border-line bg-cream/60 p-3.5">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink">
                    <Tag className="h-3.5 w-3.5 text-brass" strokeWidth={1.75} aria-hidden="true" />
                    Offers &amp; Promo Codes
                  </p>
                  {appliedCouponCode && (
                    <button
                      type="button"
                      onClick={() => {
                        applyCouponCode(null);
                        setPromoFeedback(null);
                      }}
                      className="text-[11px] font-semibold text-subtle underline hover:text-ink"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {/* Active coupon banner or input */}
                {couponEval?.valid ? (
                  <div className="mt-2.5 flex items-center justify-between border border-emerald-700/30 bg-emerald-950/[0.05] px-3 py-2 text-xs">
                    <div>
                      <span className="font-mono font-bold text-emerald-800">
                        {couponEval.coupon.code}
                      </span>
                      <span className="ml-2 text-emerald-900">
                        applied &middot; You save {formatINR(couponEval.discountAmount)}
                      </span>
                    </div>
                    <Check className="h-4 w-4 text-emerald-700" strokeWidth={2.25} />
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleApplyPromo(promoInput);
                    }}
                    className="mt-2.5 flex gap-2"
                  >
                    <label htmlFor="cart-promo-input" className="sr-only">
                      Promo code
                    </label>
                    <input
                      id="cart-promo-input"
                      type="text"
                      value={promoInput}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        if (promoFeedback) setPromoFeedback(null);
                      }}
                      placeholder="Enter promo code"
                      maxLength={24}
                      className="h-9 flex-1 border border-line-strong bg-card px-3 font-mono text-xs uppercase text-ink placeholder:font-sans placeholder:normal-case placeholder:text-subtle focus:border-ink focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-9 border border-ink bg-ink px-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-brass hover:border-brass"
                    >
                      Apply
                    </button>
                  </form>
                )}

                {couponEval && !couponEval.valid && (
                  <p className="mt-2 text-[11px] text-amber-800">{couponEval.reason}</p>
                )}
                {promoFeedback && (
                  <p className="mt-2 text-[11px] text-red-800" role="alert">
                    {promoFeedback}
                  </p>
                )}

                {/* Clickable `show_in_cart` Coupon Chips */}
                {cartVisibleCoupons.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {cartVisibleCoupons.map((c) => {
                      const check = evaluateCoupon(c.code, subtotal, activeCoupons);
                      const isApplied = couponEval?.valid && couponEval.coupon.code === c.code;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            if (isApplied) {
                              applyCouponCode(null);
                            } else {
                              handleApplyPromo(c.code);
                            }
                          }}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 border px-2.5 py-2 text-left text-xs transition-colors",
                            isApplied
                              ? "border-emerald-700/40 bg-emerald-950/[0.05]"
                              : check.valid
                                ? "border-dashed border-brass/50 bg-card hover:border-brass"
                                : "border-line bg-card/60 opacity-80 hover:opacity-100",
                          )}
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] font-bold tracking-wider text-brass">
                              {c.code}
                            </span>
                            <p className="truncate text-[11px] text-muted">{c.description}</p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em]",
                              isApplied
                                ? "text-emerald-800"
                                : check.valid
                                  ? "text-brass"
                                  : "text-subtle",
                            )}
                          >
                            {isApplied
                              ? "Applied"
                              : check.valid
                                ? `Save ${formatINR(check.discountAmount)}`
                                : check.shortfall
                                  ? `+${formatINR(check.shortfall)}`
                                  : "Tap"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Summary & Checkout Footer */}
            <div className="border-t border-line bg-cream/80 px-6 py-4">
              <dl className="space-y-1.5 text-xs text-muted">
                <div className="flex items-center justify-between">
                  <dt>Item Subtotal</dt>
                  <dd className="font-medium tabular-nums text-ink">
                    {formatINRPrecise(subtotal)}
                  </dd>
                </div>

                {discountAmount > 0 && couponEval?.valid && (
                  <div className="flex items-center justify-between text-emerald-800">
                    <dt className="font-medium">Promo ({couponEval.coupon.code})</dt>
                    <dd className="font-semibold tabular-nums">
                      &minus;{formatINRPrecise(discountAmount)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <dt>
                    CGST ({(settings.gst_percent / 2).toFixed(1)}%) + SGST (
                    {(settings.gst_percent / 2).toFixed(1)}%)
                  </dt>
                  <dd className="tabular-nums">{formatINRPrecise(cgst + sgst)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt>Hygienic Packaging</dt>
                  <dd className="tabular-nums">{formatINRPrecise(packaging)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt>Delivery</dt>
                  <dd className="tabular-nums">
                    {freeDeliveryUnlocked ? (
                      <span className="font-semibold text-emerald-800">FREE</span>
                    ) : (
                      <span>Calculated by distance</span>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-2 text-sm font-semibold text-ink">
                  <dt>Payable Subtotal</dt>
                  <dd className="tabular-nums">{formatINRPrecise(estimatedTotal)}</dd>
                </div>
              </dl>

              {/* Store closed / break / paused explanation */}
              {statusLoaded && !isAccepting && (
                <div
                  className="mt-3 border border-red-900/20 bg-red-950/[0.04] p-3 text-xs leading-relaxed text-ink"
                  role="status"
                >
                  {status.state === "paused" ? (
                    <p>
                      <span className="font-semibold">Online orders are temporarily paused</span>{" "}
                      while our kitchen clears peak orders. Please call{" "}
                      <a href={telHref(settings.phone)} className="underline">
                        {settings.phone}
                      </a>{" "}
                      or check back shortly.
                    </p>
                  ) : status.state === "break" ? (
                    <p>
                      <span className="font-semibold">Afternoon kitchen break.</span> Lunch online
                      orders closed at {status.lunchCutoffLabel}.{" "}
                      <span className="font-medium">
                        Next shift opens at {status.opensAtLabel} IST
                      </span>
                      . Your bag &amp; coupons stay saved.
                    </p>
                  ) : (
                    <p>
                      <span className="font-semibold">Online ordering is currently closed.</span>{" "}
                      Shifts: Lunch <span className="font-medium">{status.lunchWindowLabel}</span>{" "}
                      &amp; Dinner <span className="font-medium">{status.dinnerWindowLabel}</span>{" "}
                      ({settings.order_cutoff_mins}m cut-off).
                    </p>
                  )}
                </div>
              )}

              {statusLoaded && status.isClosingSoon && (
                <p className="mt-3 border border-amber-700/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-900">
                  {status.activeShift} shift closes online orders in{" "}
                  <span className="font-semibold">{status.minsRemaining} minutes</span> (
                  {status.cutoffLabel} IST).
                </p>
              )}

              <button
                type="button"
                disabled={!statusLoaded || !isAccepting}
                onClick={() => {
                  closeCart();
                  router.push("/checkout");
                }}
                className="btn btn-primary mt-3.5 w-full"
              >
                {!statusLoaded
                  ? "Checking Kitchen Hours..."
                  : isAccepting
                    ? `Proceed to Checkout • ${formatINR(Math.round(estimatedTotal))}`
                    : status.statusLabel}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
