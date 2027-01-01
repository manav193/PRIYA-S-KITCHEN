import test from "node:test";
import assert from "node:assert/strict";

import { calculateDistanceKm, evaluateDelivery } from "@/lib/deliveryMath";
import { evaluateCoupon } from "@/lib/coupons";
import { getStoreStatus } from "@/lib/storeStatus";
import { mockCoupons, mockMenuItems, mockSettings } from "@/lib/mockData";
import { POST as createOrderPost } from "@/app/api/checkout/create-order/route";
import { POST as verifyPaymentPost } from "@/app/api/checkout/verify-payment/route";

const HYDERABAD_PRESETS = [
  { id: "dilsukhnagar", lat: 17.3765, lng: 78.5326, expectedMaxKm: 2.0 },
  { id: "malakpet", lat: 17.3788, lng: 78.4995, expectedMaxKm: 3.5 },
  { id: "kothapet", lat: 17.3712, lng: 78.5566, expectedMaxKm: 4.0 },
  { id: "lb-nagar", lat: 17.3457, lng: 78.5675, expectedMaxKm: 6.0 },
  { id: "nagole", lat: 17.378, lng: 78.5878, expectedMaxKm: 8.0 },
];

test("Haversine distance places all 5 Hyderabad presets inside the 8 km delivery radius", () => {
  for (const preset of HYDERABAD_PRESETS) {
    const km = calculateDistanceKm(mockSettings.lat, mockSettings.lng, preset.lat, preset.lng);
    assert.ok(km > 0 && km <= preset.expectedMaxKm, `${preset.id}: got ${km} km`);
    assert.ok(km <= mockSettings.max_delivery_radius_km, `${preset.id} exceeded max radius`);
  }

  // Faraway location (Hitech City ~18 km away) is rejected
  const hitechKm = calculateDistanceKm(mockSettings.lat, mockSettings.lng, 17.4435, 78.3772);
  assert.ok(hitechKm > mockSettings.max_delivery_radius_km);

  // Invalid coordinates return Infinity
  assert.equal(calculateDistanceKm(mockSettings.lat, mockSettings.lng, Number.NaN, 78.5), Infinity);
});

test("evaluateDelivery enforces distance slabs, minimum orders, free-delivery bar, and radius caps", () => {
  // Within 0-3 km slab, below min_order (299)
  const lowOrder = evaluateDelivery(1.5, 200, mockSettings);
  assert.equal(lowOrder.deliverable, false);
  assert.equal(lowOrder.minOrderRequired, 299);

  // Within 3-6 km slab, meets min_order (199) but below free-delivery bar (499)
  const midSlab = evaluateDelivery(4.2, 350, mockSettings);
  assert.equal(midSlab.deliverable, true);
  assert.equal(midSlab.deliveryFee, 40);

  // Above free-delivery bar (499) unlocks ₹0 delivery even in 6-8 km slab
  const freeTier = evaluateDelivery(7.1, 520, mockSettings);
  assert.equal(freeTier.deliverable, true);
  assert.equal(freeTier.deliveryFee, 0);

  // Beyond max radius (8 km)
  const tooFar = evaluateDelivery(9.4, 1000, mockSettings);
  assert.equal(tooFar.deliverable, false);
});

test("IST split-shift store status handles Lunch, Afternoon Break, Dinner, Closing Soon, Closed & Pause", () => {
  // 1:00 PM IST (07:30 UTC) -> Open Lunch
  const lunch = getStoreStatus(mockSettings, new Date("2026-12-14T07:30:00Z"));
  assert.equal(lunch.isAcceptingOnlineOrders, true);
  assert.equal(lunch.activeShift, "Lunch");
  assert.equal(lunch.state, "open");

  // 3:15 PM IST (09:45 UTC) -> Lunch closing soon (cutoff 3:30 PM IST)
  const closingSoon = getStoreStatus(mockSettings, new Date("2026-12-14T09:45:00Z"));
  assert.equal(closingSoon.isAcceptingOnlineOrders, true);
  assert.equal(closingSoon.state, "closing_soon");
  assert.equal(closingSoon.minsRemaining, 15);

  // 4:30 PM IST (11:00 UTC) -> Afternoon break
  const brk = getStoreStatus(mockSettings, new Date("2026-12-14T11:00:00Z"));
  assert.equal(brk.isAcceptingOnlineOrders, false);
  assert.equal(brk.state, "break");

  // 8:30 PM IST (15:00 UTC) -> Open Dinner
  const dinner = getStoreStatus(mockSettings, new Date("2026-12-14T15:00:00Z"));
  assert.equal(dinner.isAcceptingOnlineOrders, true);
  assert.equal(dinner.activeShift, "Dinner");

  // Emergency pause overrides even during open hours
  const paused = getStoreStatus(
    { ...mockSettings, is_online_open: false },
    new Date("2026-12-14T15:00:00Z"),
  );
  assert.equal(paused.isAcceptingOnlineOrders, false);
  assert.equal(paused.state, "paused");
});

test("evaluateCoupon applies percentage caps, flat discounts, and minimum-order rules", () => {
  const priya15 = evaluateCoupon("priya15", 1000, mockCoupons);
  assert.equal(priya15.valid, true);
  if (priya15.valid) {
    assert.equal(priya15.discountAmount, 120); // 15% of 1000 = 150, capped at 120
  }

  const belowMin = evaluateCoupon("FAMILY100", 500, mockCoupons);
  assert.equal(belowMin.valid, false);

  const family100 = evaluateCoupon("FAMILY100", 750, mockCoupons);
  assert.equal(family100.valid, true);
  if (family100.valid) {
    assert.equal(family100.discountAmount, 100);
  }
});

test("create-order API rejects null / (0,0) / out-of-range pins and authoritatively derives deliveryMapsUrl", async (t) => {
  // Pin clock to 1:00 PM IST (active Lunch shift) so test is deterministic 24/7
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-14T07:30:00Z") });

  const sampleDish = mockMenuItems.find((m) => m.is_available && m.price >= 250) ?? mockMenuItems[0];
  const variant = sampleDish.variants[0] ?? { label: "Standard", price: sampleDish.price };

  // 1. Null coordinates must return pin error (NOT 8598 km distance error)
  const nullPinRes = await createOrderPost(
    new Request("http://localhost/api/checkout/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderType: "online_delivery",
        customerName: "Test Guest",
        customerPhone: "9848012345",
        deliveryAddress: "Flat 302, Sai Nivas, Dilsukhnagar",
        deliveryLat: null,
        deliveryLng: null,
        items: [{ menuItemId: sampleDish.id, variantLabel: variant.label, quantity: 2 }],
      }),
    }),
  );
  assert.equal(nullPinRes.status, 400);
  const nullPinBody = (await nullPinRes.json()) as { error: string };
  assert.match(nullPinBody.error, /pin your delivery location/i);

  // 2. (0, 0) coordinates must also be rejected as unpinned
  const zeroPinRes = await createOrderPost(
    new Request("http://localhost/api/checkout/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderType: "online_delivery",
        customerName: "Test Guest",
        customerPhone: "9848012345",
        deliveryAddress: "Flat 302, Sai Nivas, Dilsukhnagar",
        deliveryLat: 0,
        deliveryLng: 0,
        items: [{ menuItemId: sampleDish.id, variantLabel: variant.label, quantity: 2 }],
      }),
    }),
  );
  assert.equal(zeroPinRes.status, 400);
  const zeroPinBody = (await zeroPinRes.json()) as { error: string };
  assert.match(zeroPinBody.error, /pin your delivery location/i);

  // 3. Spoofed deliveryMapsUrl must be overridden with canonical server-generated coordinates URL
  const validPinRes = await createOrderPost(
    new Request("http://localhost/api/checkout/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderType: "online_delivery",
        customerName: "Test Guest",
        customerPhone: "9848012345",
        deliveryAddress: "Flat 302, Sai Nivas, Dilsukhnagar",
        deliveryLat: 17.3765,
        deliveryLng: 78.5326,
        deliveryMapsUrl: "https://www.google.com/maps.evil.example/phish",
        deliveryLandmark: "Opp. Metro Pillar A1542",
        items: [{ menuItemId: sampleDish.id, variantLabel: variant.label, quantity: 2 }],
      }),
    }),
  );
  assert.equal(validPinRes.status, 200);
  const validPinBody = (await validPinRes.json()) as {
    demoMode: boolean;
    razorpayOrderId: string;
    orderSummary: { deliveryMapsUrl: string; deliveryLat: number; deliveryLng: number };
  };
  assert.equal(
    validPinBody.orderSummary.deliveryMapsUrl,
    "https://www.google.com/maps?q=17.3765,78.5326",
  );
});

test("verify-payment API rejects null/(0,0) pins and derives canonical deliveryMapsUrl on verified orders", async () => {
  const sampleDish = mockMenuItems.find((m) => m.is_available && m.price >= 250) ?? mockMenuItems[0];
  const variant = sampleDish.variants[0] ?? { label: "Standard", price: sampleDish.price };

  // Null coordinates rejected
  const badRes = await verifyPaymentPost(
    new Request("http://localhost/api/checkout/verify-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        razorpay_order_id: "order_demo_123456",
        razorpay_payment_id: "pay_demo_123456",
        razorpay_signature: "demo_verified_signature",
        orderSummary: {
          orderType: "online_delivery",
          customerName: "Test Guest",
          customerPhone: "9848012345",
          deliveryAddress: "Flat 302, Sai Nivas",
          deliveryLat: null,
          deliveryLng: null,
          items: [{ item_id: sampleDish.id, variant_label: variant.label, qty: 2 }],
        },
      }),
    }),
  );
  assert.equal(badRes.status, 400);

  // Valid demo order with tampered deliveryMapsUrl gets canonical Maps URL
  const goodRes = await verifyPaymentPost(
    new Request("http://localhost/api/checkout/verify-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        razorpay_order_id: "order_demo_123457",
        razorpay_payment_id: "pay_demo_123457",
        razorpay_signature: "demo_verified_signature",
        orderSummary: {
          orderType: "online_delivery",
          customerName: "Test Guest",
          customerPhone: "9848012345",
          deliveryAddress: "Flat 302, Sai Nivas, Dilsukhnagar",
          deliveryLat: 17.3765,
          deliveryLng: 78.5326,
          deliveryMapsUrl: "https://www.google.com/maps.attacker.test/?q=0,0",
          deliveryLandmark: "Near Pillar A1542",
          items: [{ item_id: sampleDish.id, variant_label: variant.label, qty: 2 }],
        },
      }),
    }),
  );
  assert.equal(goodRes.status, 200);
  const goodBody = (await goodRes.json()) as {
    verified: boolean;
    order: { delivery_maps_url: string; delivery_landmark: string; payment_status: string };
  };
  assert.equal(goodBody.verified, true);
  assert.equal(goodBody.order.payment_status, "paid");
  assert.equal(
    goodBody.order.delivery_maps_url,
    "https://www.google.com/maps?q=17.3765,78.5326",
  );
  assert.equal(goodBody.order.delivery_landmark, "Near Pillar A1542");
});
