import { NextResponse } from "next/server";
import { getActiveCoupons, getMenuItems, getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";
import { getStoreStatus } from "@/lib/storeStatus";
import { evaluateCoupon } from "@/lib/coupons";
import { calculateDistanceKm, evaluateDelivery } from "@/lib/deliveryMath";
import { isPlaceholderEnv } from "@/lib/supabase/config";
import type { OrderItem } from "@/types/database";

interface CreateOrderItemInput {
  menuItemId?: string;
  item_id?: string;
  variantLabel?: string;
  variant_label?: string;
  quantity?: number;
  qty?: number;
  instructions?: string;
  notes?: string;
}

interface CreateOrderRequestBody {
  orderType?: "online_delivery" | "takeaway";
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string | null;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  deliveryMapsUrl?: string | null;
  deliveryLandmark?: string | null;
  couponCode?: string | null;
  items?: CreateOrderItemInput[];
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export async function POST(request: Request) {
  let body: CreateOrderRequestBody;
  try {
    body = (await request.json()) as CreateOrderRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const orderType = body.orderType;
  if (orderType !== "online_delivery" && orderType !== "takeaway") {
    return NextResponse.json(
      { error: "Invalid orderType. Expected 'online_delivery' or 'takeaway'." },
      { status: 400 },
    );
  }

  const customerName = (body.customerName ?? "").trim();
  if (customerName.length < 2) {
    return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
  }

  const customerPhone = (body.customerPhone ?? "").trim();
  const phoneDigits = customerPhone.replace(/\D/g, "");
  if (phoneDigits.length < 10) {
    return NextResponse.json(
      { error: "Please enter a valid 10-digit mobile number." },
      { status: 400 },
    );
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  }

  const [settings, menuItems, activeCoupons] = await Promise.all([
    getSettings({ fresh: true }),
    getMenuItems({ fresh: true }),
    getActiveCoupons({ fresh: true }),
  ]);

  // 1. Re-check live IST store shift hours & Admin emergency pause toggle
  const storeStatus = getStoreStatus(settings);
  if (!storeStatus.isAcceptingOnlineOrders) {
    const message =
      storeStatus.state === "paused"
        ? "Online ordering is temporarily paused by the kitchen. Dine-in service remains open."
        : `Online ordering is currently closed (${storeStatus.statusLabel}).`;
    return NextResponse.json(
      {
        error: message,
        state: storeStatus.state,
        statusLabel: storeStatus.statusLabel,
      },
      { status: 400 },
    );
  }

  // 2. Authoritative server-side menu pricing & availability lookup
  const menuById = new Map(menuItems.map((m) => [m.id, m]));
  const nowIso = new Date().toISOString();
  const canonicalItems: OrderItem[] = [];

  for (const raw of rawItems) {
    const itemId = (raw.menuItemId ?? raw.item_id ?? "").trim();
    const dish = menuById.get(itemId);
    if (!dish) {
      return NextResponse.json(
        { error: "One or more items in your bag are no longer on the menu." },
        { status: 400 },
      );
    }
    if (!dish.is_available) {
      return NextResponse.json(
        { error: `"${dish.name}" is currently out of stock. Please remove it to proceed.` },
        { status: 400 },
      );
    }

    const qty = Math.floor(Number(raw.quantity ?? raw.qty ?? 0));
    if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
      return NextResponse.json(
        { error: `Invalid quantity for "${dish.name}".` },
        { status: 400 },
      );
    }

    const requestedLabel = (raw.variantLabel ?? raw.variant_label ?? "Standard").trim();
    const variants =
      dish.variants && dish.variants.length > 0
        ? dish.variants
        : [{ label: "Standard", price: dish.price }];

    const matchedVariant =
      variants.find((v) => v.label.toLowerCase() === requestedLabel.toLowerCase()) ??
      (variants.length === 1 ? variants[0] : null);

    if (!matchedVariant) {
      return NextResponse.json(
        { error: `Invalid portion "${requestedLabel}" for "${dish.name}".` },
        { status: 400 },
      );
    }

    const notes = (raw.instructions ?? raw.notes ?? "").trim().slice(0, 140);
    canonicalItems.push({
      line_id: crypto.randomUUID(),
      item_id: dish.id,
      name: dish.name,
      variant_label: matchedVariant.label,
      price: matchedVariant.price,
      qty,
      notes,
      kot_batch: 1,
      added_at: nowIso,
      is_veg: dish.is_veg,
    });
  }

  const subtotal = round2(
    canonicalItems.reduce((sum, item) => sum + item.price * item.qty, 0),
  );

  // 3. Server-side coupon discount calculation
  let discount = 0;
  let appliedCouponCode: string | null = null;
  const rawCouponCode = (body.couponCode ?? "").trim();
  if (rawCouponCode) {
    const couponEval = evaluateCoupon(rawCouponCode, subtotal, activeCoupons);
    if (!couponEval.valid) {
      return NextResponse.json({ error: couponEval.reason }, { status: 400 });
    }
    discount = couponEval.discountAmount;
    appliedCouponCode = couponEval.coupon.code;
  }

  // 4. Server-side delivery radius & fee evaluation (0 for takeaway)
  let deliveryAddress: string | null = null;
  let deliveryLat: number | null = null;
  let deliveryLng: number | null = null;
  let deliveryMapsUrl: string | null = null;
  let deliveryLandmark: string | null = null;
  let distanceKm: number | null = null;
  let deliveryFee = 0;

  if (orderType === "online_delivery") {
    deliveryAddress = (body.deliveryAddress ?? "").trim();
    if (deliveryAddress.length < 5) {
      return NextResponse.json(
        { error: "Please enter a complete delivery address." },
        { status: 400 },
      );
    }

    const rawLat = body.deliveryLat;
    const rawLng = body.deliveryLng;
    deliveryLat =
      rawLat === null || rawLat === undefined || rawLat === ("" as unknown)
        ? Number.NaN
        : typeof rawLat === "number"
          ? rawLat
          : Number(rawLat);
    deliveryLng =
      rawLng === null || rawLng === undefined || rawLng === ("" as unknown)
        ? Number.NaN
        : typeof rawLng === "number"
          ? rawLng
          : Number(rawLng);

    if (
      !Number.isFinite(deliveryLat) ||
      !Number.isFinite(deliveryLng) ||
      deliveryLat < -90 ||
      deliveryLat > 90 ||
      deliveryLng < -180 ||
      deliveryLng > 180 ||
      (deliveryLat === 0 && deliveryLng === 0)
    ) {
      return NextResponse.json(
        { error: "Please pin your delivery location on the map." },
        { status: 400 },
      );
    }

    // Authoritatively derive Google Maps pin URL from validated coordinates
    deliveryMapsUrl = `https://www.google.com/maps?q=${deliveryLat},${deliveryLng}`;
    deliveryLandmark = (body.deliveryLandmark ?? "").trim().slice(0, 160) || null;

    distanceKm = calculateDistanceKm(settings.lat, settings.lng, deliveryLat, deliveryLng);
    const deliveryEval = evaluateDelivery(distanceKm, subtotal, settings);
    if (!deliveryEval.deliverable) {
      return NextResponse.json(
        { error: deliveryEval.reason, distanceKm },
        { status: 400 },
      );
    }
    deliveryFee = deliveryEval.deliveryFee;
  }

  // 5. Packaging & GST (only applied when gst_percent > 0 in settings)
  const packagingFee = round2(Math.max(0, settings.packaging_fee));
  const taxableSubtotal = round2(Math.max(0, subtotal - discount));
  const gstRate = settings.gst_percent > 0 ? settings.gst_percent : 0;
  const halfGstRate = gstRate / 2;
  const cgst = round2((taxableSubtotal * halfGstRate) / 100);
  const sgst = round2((taxableSubtotal * halfGstRate) / 100);
  const grandTotal = round2(taxableSubtotal + cgst + sgst + deliveryFee + packagingFee);
  const amountPaise = Math.round(grandTotal * 100);

  if (amountPaise < 100) {
    return NextResponse.json(
      { error: "Order total must be at least ₹1.00." },
      { status: 400 },
    );
  }

  const orderSummary = {
    orderType,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryLat,
    deliveryLng,
    deliveryMapsUrl,
    deliveryLandmark,
    distanceKm,
    items: canonicalItems,
    subtotal,
    discount,
    appliedCouponCode,
    cgst,
    sgst,
    deliveryFee,
    packagingFee,
    grandTotal,
  };

  // 6. Create Razorpay Order via Edge-safe fetch() or return Demo Mode payload
  const rawKeyId = process.env.RAZORPAY_KEY_ID?.trim();
  const rawKeySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const keyId = !isPlaceholderEnv(rawKeyId) ? rawKeyId : undefined;
  const keySecret = !isPlaceholderEnv(rawKeySecret) ? rawKeySecret : undefined;

  if (keyId && keySecret) {
    const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
    const rpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `pk_${Date.now()}`,
        notes: {
          order_type: orderType,
          customer_name: customerName,
          customer_phone: customerPhone,
          coupon: appliedCouponCode ?? "",
        },
      }),
    });

    if (!rpRes.ok) {
      const errText = await rpRes.text().catch(() => "");
      return NextResponse.json(
        {
          error: "Unable to initiate Razorpay payment order.",
          details: errText || `Razorpay HTTP ${rpRes.status}`,
        },
        { status: 502 },
      );
    }

    const rpOrder = (await rpRes.json()) as {
      id: string;
      amount: number;
      currency: string;
    };

    return NextResponse.json({
      demoMode: false,
      keyId,
      razorpayOrderId: rpOrder.id,
      amountPaise: rpOrder.amount,
      currency: rpOrder.currency || "INR",
      orderSummary,
    });
  }

  return NextResponse.json({
    demoMode: true,
    razorpayOrderId: `order_demo_${Date.now()}`,
    amountPaise,
    currency: "INR",
    orderSummary,
  });
}
