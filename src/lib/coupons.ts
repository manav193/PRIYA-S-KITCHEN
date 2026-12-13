import type { Coupon } from "@/types/database";
import { formatINR } from "@/lib/format";

export type CouponEvaluation =
  | {
      valid: true;
      coupon: Coupon;
      discountAmount: number;
    }
  | {
      valid: false;
      coupon?: Coupon;
      shortfall?: number;
      reason: string;
    };

export function evaluateCoupon(
  rawCode: string,
  subtotal: number,
  coupons: Coupon[],
  now: Date = new Date(),
): CouponEvaluation {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, reason: "Please enter a promo code." };
  }

  const coupon = coupons.find((c) => c.code.toUpperCase() === code && c.is_active);
  if (!coupon) {
    return { valid: false, reason: `"${code}" is not an active promo code.` };
  }

  if (coupon.valid_until) {
    const expiry = new Date(coupon.valid_until).getTime();
    if (Number.isFinite(expiry) && expiry < now.getTime()) {
      return { valid: false, coupon, reason: `${coupon.code} has expired.` };
    }
  }

  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    return { valid: false, coupon, reason: `${coupon.code} has reached its redemption limit.` };
  }

  if (subtotal < coupon.min_order_amount) {
    const shortfall = Math.ceil(coupon.min_order_amount - subtotal);
    return {
      valid: false,
      coupon,
      shortfall,
      reason: `Add ${formatINR(shortfall)} more to apply ${coupon.code} (min. order ${formatINR(coupon.min_order_amount)}).`,
    };
  }

  let discount =
    coupon.discount_type === "percentage"
      ? Math.round((subtotal * coupon.discount_value) / 100)
      : Math.round(coupon.discount_value);

  if (coupon.discount_type === "percentage" && coupon.max_discount !== null) {
    discount = Math.min(discount, Math.round(coupon.max_discount));
  }

  discount = Math.max(0, Math.min(discount, Math.round(subtotal)));

  return {
    valid: true,
    coupon,
    discountAmount: discount,
  };
}
