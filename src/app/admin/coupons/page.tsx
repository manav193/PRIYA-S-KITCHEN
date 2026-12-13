"use client";

import { useState } from "react";
import { Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import type { Coupon, DiscountType } from "@/types/database";
import { cn, formatDate, formatINR } from "@/lib/format";

interface CouponDraft {
  id?: string;
  code: string;
  description: string;
  discount_type: DiscountType;
  discount_value: number;
  max_discount: string;
  min_order_amount: number;
  valid_until: string;
  usage_limit: string;
  used_count: number;
  show_in_cart: boolean;
  is_active: boolean;
  created_at?: string;
}

function emptyDraft(): CouponDraft {
  return {
    code: "",
    description: "",
    discount_type: "percentage",
    discount_value: 10,
    max_discount: "100",
    min_order_amount: 399,
    valid_until: "",
    usage_limit: "",
    used_count: 0,
    show_in_cart: true,
    is_active: true,
  };
}

function toDraft(c: Coupon): CouponDraft {
  return {
    id: c.id,
    code: c.code,
    description: c.description,
    discount_type: c.discount_type,
    discount_value: c.discount_value,
    max_discount: c.max_discount !== null ? String(c.max_discount) : "",
    min_order_amount: c.min_order_amount,
    valid_until: c.valid_until ? c.valid_until.slice(0, 10) : "",
    usage_limit: c.usage_limit !== null ? String(c.usage_limit) : "",
    used_count: c.used_count,
    show_in_cart: c.show_in_cart,
    is_active: c.is_active,
    created_at: c.created_at,
  };
}

export default function AdminCouponsPage() {
  const { coupons, upsertCoupon, toggleCouponFlag, removeCoupon, isBusy } = useAdmin();
  const [modalDraft, setModalDraft] = useState<CouponDraft | null>(null);

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!modalDraft) return;

    const ok = await upsertCoupon({
      id: modalDraft.id,
      created_at: modalDraft.created_at,
      code: modalDraft.code.trim().toUpperCase(),
      description: modalDraft.description.trim(),
      discount_type: modalDraft.discount_type,
      discount_value: Math.max(1, Number(modalDraft.discount_value) || 0),
      max_discount:
        modalDraft.discount_type === "percentage" && modalDraft.max_discount.trim()
          ? Math.max(1, Number(modalDraft.max_discount))
          : null,
      min_order_amount: Math.max(0, Number(modalDraft.min_order_amount) || 0),
      valid_until: modalDraft.valid_until
        ? new Date(`${modalDraft.valid_until}T23:59:59+05:30`).toISOString()
        : null,
      usage_limit: modalDraft.usage_limit.trim()
        ? Math.max(1, Math.floor(Number(modalDraft.usage_limit)))
        : null,
      used_count: modalDraft.used_count,
      show_in_cart: modalDraft.show_in_cart,
      is_active: modalDraft.is_active,
    });

    if (ok) setModalDraft(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow eyebrow-rule">Promotions &amp; Cart Sync</p>
          <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
            Coupons <span className="italic font-normal">Manager</span>
          </h1>
          <p className="mt-2 text-sm text-muted">
            Coupons marked <strong>Active</strong> &amp; <strong>Show in Cart</strong> appear as
            one-tap chips inside the customer slide-over bag drawer.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalDraft(emptyDraft())}
          className="btn btn-primary"
        >
          <Plus className="h-4 w-4" />
          New Promo Code
        </button>
      </div>

      {/* Coupons Grid */}
      {coupons.length === 0 ? (
        <div className="border border-line bg-card p-12 text-center">
          <p className="font-serif text-2xl text-ink">No promo codes created yet.</p>
          <button
            type="button"
            onClick={() => setModalDraft(emptyDraft())}
            className="btn btn-primary mt-5"
          >
            Create First Coupon
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {coupons.map((c) => (
            <article
              key={c.id}
              className={cn(
                "flex flex-col justify-between border bg-card p-6 transition-colors",
                c.is_active ? "border-line" : "border-line opacity-65",
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 border border-brass/40 bg-brass-tint px-3 py-1 font-mono text-sm font-bold tracking-wider text-brass">
                      <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                      {c.code}
                    </span>
                    <span className="text-xs font-semibold text-ink">
                      {c.discount_type === "percentage"
                        ? `${c.discount_value}% OFF${c.max_discount ? ` (up to ${formatINR(c.max_discount)})` : ""}`
                        : `Flat ${formatINR(c.discount_value)} OFF`}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setModalDraft(toDraft(c))}
                      className="inline-flex h-8 w-8 items-center justify-center border border-line text-muted hover:border-ink hover:text-ink"
                      aria-label={`Edit ${c.code}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCoupon(c.id)}
                      className="inline-flex h-8 w-8 items-center justify-center border border-line text-muted hover:border-red-800 hover:text-red-800"
                      aria-label={`Delete ${c.code}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm text-muted">
                  {c.description || "Promotional discount code"}
                </p>

                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-xs">
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-subtle">
                      Min Order
                    </dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                      {formatINR(c.min_order_amount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-subtle">
                      Redemptions
                    </dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                      {c.used_count}
                      {c.usage_limit !== null ? ` / ${c.usage_limit}` : " (unlimited)"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.16em] text-subtle">
                      Valid Until
                    </dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {c.valid_until ? formatDate(c.valid_until) : "No expiry"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-4">
                <button
                  type="button"
                  role="switch"
                  aria-checked={c.is_active}
                  onClick={() => toggleCouponFlag(c.id, "is_active", !c.is_active)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-ink"
                >
                  <span
                    className={cn(
                      "relative inline-flex h-4 w-7 items-center rounded-full transition-colors",
                      c.is_active ? "bg-emerald-700" : "bg-line-strong",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-3 w-3 rounded-full bg-white transition-transform",
                        c.is_active ? "translate-x-3.5" : "translate-x-0.5",
                      )}
                    />
                  </span>
                  <span>{c.is_active ? "Active" : "Inactive"}</span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={c.show_in_cart}
                  onClick={() => toggleCouponFlag(c.id, "show_in_cart", !c.show_in_cart)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-ink"
                >
                  <span
                    className={cn(
                      "relative inline-flex h-4 w-7 items-center rounded-full transition-colors",
                      c.show_in_cart ? "bg-brass" : "bg-line-strong",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-3 w-3 rounded-full bg-white transition-transform",
                        c.show_in_cart ? "translate-x-3.5" : "translate-x-0.5",
                      )}
                    />
                  </span>
                  <span>Show in Cart Drawer</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Coupon Modal */}
      {modalDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coupon-modal-title"
        >
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto border border-line bg-card p-6 sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h2 id="coupon-modal-title" className="font-serif text-2xl font-medium text-ink">
                {modalDraft.id ? `Edit ${modalDraft.code}` : "Create Promo Code"}
              </h2>
              <button
                type="button"
                onClick={() => setModalDraft(null)}
                className="inline-flex h-8 w-8 items-center justify-center border border-line text-ink"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cp-code" className="label">
                    Promo Code *
                  </label>
                  <input
                    id="cp-code"
                    type="text"
                    required
                    maxLength={24}
                    value={modalDraft.code}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, code: e.target.value.toUpperCase() })
                    }
                    placeholder="PRIYA15"
                    className="field font-mono uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="cp-type" className="label">
                    Discount Type *
                  </label>
                  <select
                    id="cp-type"
                    value={modalDraft.discount_type}
                    onChange={(e) =>
                      setModalDraft({
                        ...modalDraft,
                        discount_type: e.target.value as DiscountType,
                      })
                    }
                    className="field"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="flat">Flat Amount (₹)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cp-desc" className="label">
                  Customer Description *
                </label>
                <input
                  id="cp-desc"
                  type="text"
                  required
                  value={modalDraft.description}
                  onChange={(e) => setModalDraft({ ...modalDraft, description: e.target.value })}
                  placeholder="15% off up to ₹120 on orders above ₹399"
                  className="field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="cp-val" className="label">
                    {modalDraft.discount_type === "percentage" ? "Discount %" : "Flat Off (₹)"} *
                  </label>
                  <input
                    id="cp-val"
                    type="number"
                    min={1}
                    max={modalDraft.discount_type === "percentage" ? 100 : 10000}
                    required
                    value={modalDraft.discount_value}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, discount_value: Number(e.target.value) })
                    }
                    className="field"
                  />
                </div>

                {modalDraft.discount_type === "percentage" && (
                  <div>
                    <label htmlFor="cp-cap" className="label">
                      Max Cap (₹)
                    </label>
                    <input
                      id="cp-cap"
                      type="number"
                      min={1}
                      value={modalDraft.max_discount}
                      onChange={(e) =>
                        setModalDraft({ ...modalDraft, max_discount: e.target.value })
                      }
                      placeholder="120"
                      className="field"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="cp-min" className="label">
                    Min Order (₹)
                  </label>
                  <input
                    id="cp-min"
                    type="number"
                    min={0}
                    value={modalDraft.min_order_amount}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, min_order_amount: Number(e.target.value) })
                    }
                    className="field"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="cp-exp" className="label">
                    Valid Until (Optional)
                  </label>
                  <input
                    id="cp-exp"
                    type="date"
                    value={modalDraft.valid_until}
                    onChange={(e) => setModalDraft({ ...modalDraft, valid_until: e.target.value })}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="cp-limit" className="label">
                    Usage Limit (Optional)
                  </label>
                  <input
                    id="cp-limit"
                    type="number"
                    min={1}
                    value={modalDraft.usage_limit}
                    onChange={(e) => setModalDraft({ ...modalDraft, usage_limit: e.target.value })}
                    placeholder="Unlimited"
                    className="field"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-6 border-t border-line pt-4 text-sm">
                <label className="inline-flex items-center gap-2 font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={modalDraft.is_active}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, is_active: e.target.checked })
                    }
                    className="h-4 w-4 accent-brass"
                  />
                  Active immediately
                </label>

                <label className="inline-flex items-center gap-2 font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={modalDraft.show_in_cart}
                    onChange={(e) =>
                      setModalDraft({ ...modalDraft, show_in_cart: e.target.checked })
                    }
                    className="h-4 w-4 accent-brass"
                  />
                  Show as clickable chip in Cart Drawer
                </label>
              </div>
            </div>

            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalDraft(null)}
                className="btn btn-outline"
              >
                Cancel
              </button>
              <button type="submit" disabled={isBusy} className="btn btn-primary">
                {isBusy ? "Saving..." : "Save Promo Code"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
