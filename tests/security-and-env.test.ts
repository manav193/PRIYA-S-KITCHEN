import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { GET as trackOrderGet } from "@/app/api/orders/track/route";
import { POST as razorpayWebhookPost } from "@/app/api/webhooks/razorpay/route";
import { GET as healthGet } from "@/app/api/health/route";
import { isPlaceholderEnv } from "@/lib/supabase/config";
import { mockOrders } from "@/lib/mockData";

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

test("/api/orders/track rejects SQL ILIKE wildcards & malformed order numbers and omits customer PII", async () => {
  for (const bad of ["%", "PK%", "PK261213-____", "'; DROP TABLE orders;--", "INVALID"]) {
    const res = await trackOrderGet(
      new Request(`http://localhost/api/orders/track?order=${encodeURIComponent(bad)}`),
    );
    assert.equal(res.status, 400, `Expected 400 for query "${bad}"`);
  }

  const sampleOnline = mockOrders.find((o) => o.order_type !== "dine_in");
  assert.ok(sampleOnline, "Expected a seeded online order in mockOrders");

  const okRes = await trackOrderGet(
    new Request(
      `http://localhost/api/orders/track?order=${encodeURIComponent(sampleOnline.order_number)}`,
    ),
  );
  assert.equal(okRes.status, 200);
  const body = (await okRes.json()) as { order: Record<string, unknown> | null };
  assert.ok(body.order);
  assert.equal(body.order.order_number, sampleOnline.order_number);
  // Customer phone & Razorpay IDs must never be exposed on public tracker
  assert.equal("customer_phone" in body.order, false);
  assert.equal("razorpay_payment_id" in body.order, false);
  assert.equal("razorpay_order_id" in body.order, false);
});

test("/api/webhooks/razorpay rejects unconfigured secret or invalid HMAC signatures", async () => {
  const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  try {
    const unconfRes = await razorpayWebhookPost(
      new Request("http://localhost/api/webhooks/razorpay", {
        method: "POST",
        body: "{}",
      }),
    );
    assert.equal(unconfRes.status, 503);

    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret_value_12345";
    const missingSigRes = await razorpayWebhookPost(
      new Request("http://localhost/api/webhooks/razorpay", {
        method: "POST",
        body: JSON.stringify({ event: "payment.captured" }),
      }),
    );
    assert.equal(missingSigRes.status, 401);

    const wrongSigRes = await razorpayWebhookPost(
      new Request("http://localhost/api/webhooks/razorpay", {
        method: "POST",
        headers: { "x-razorpay-signature": "00000000000000000000000000000000" },
        body: JSON.stringify({ event: "payment.captured" }),
      }),
    );
    assert.equal(wrongSigRes.status, 401);
  } finally {
    if (prevSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
  }
});

test("/api/health responds cleanly without exposing secrets", async () => {
  const res = await healthGet();
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; db: string; istTime: string };
  assert.equal(body.ok, true);
  assert.equal(body.db, "demo");
  assert.ok(body.istTime.length > 0);
});

test("/api/checkout/verify-payment rejects tampered orderSummary whose grandTotal differs from paid Razorpay order", async () => {
  const { POST: verifyPaymentPost } = await import("@/app/api/checkout/verify-payment/route");
  const { mockMenuItems } = await import("@/lib/mockData");
  const crypto = await import("node:crypto");

  const prevKeyId = process.env.RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const origFetch = globalThis.fetch;

  const secret = "rzp_test_unit_secret_987654";
  const orderId = "order_live_tamper_test";
  const paymentId = "pay_live_tamper_test";
  const validSig = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  process.env.RAZORPAY_KEY_ID = "rzp_test_unit_key_12345";
  process.env.RAZORPAY_KEY_SECRET = secret;

  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ id: orderId, amount: 10000, currency: "INR" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })) as typeof fetch;

  try {
    const expensiveDish = mockMenuItems.find((m) => m.price >= 300) ?? mockMenuItems[0];
    const variant = expensiveDish.variants[0] ?? { label: "Standard", price: expensiveDish.price };

    const res = await verifyPaymentPost(
      new Request("http://localhost/api/checkout/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: validSig,
          orderSummary: {
            orderType: "takeaway",
            customerName: "Tamper Tester",
            customerPhone: "9848012345",
            items: [{ item_id: expensiveDish.id, variant_label: variant.label, qty: 3 }],
          },
        }),
      }),
    );

    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.match(body.error, /does not match/i);
  } finally {
    globalThis.fetch = origFetch;
    if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevKeyId;
    if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
  }
});

test("isPlaceholderEnv catches empty and template placeholder values", () => {
  assert.equal(isPlaceholderEnv(""), true);
  assert.equal(isPlaceholderEnv(undefined), true);
  assert.equal(isPlaceholderEnv("https://your-project-ref.supabase.co"), true);
  assert.equal(isPlaceholderEnv("rzp_test_xxxxxxxxxxxx"), true);
  assert.equal(isPlaceholderEnv("https://realproj12345.supabase.co"), false);
});

test("Security audit: zero hardcoded secrets in src/ or scripts/ and server secrets never leak to client bundles", () => {
  const root = process.cwd();
  const files = [
    ...walkFiles(path.join(root, "src")),
    ...walkFiles(path.join(root, "scripts")),
  ];

  const secretPatterns = [
    { name: "Razorpay live key", re: /\brzp_live_[A-Za-z0-9]{8,}\b/ },
    { name: "JWT / Supabase key", re: /\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\b/ },
    { name: "Supabase secret key", re: /\bsb_secret_[A-Za-z0-9_-]{10,}\b/ },
    { name: "Google API key", re: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
    { name: "Private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
    { name: "GitHub PAT", re: /\bghp_[A-Za-z0-9]{20,}\b/ },
  ];

  const serverOnlyTokens = [
    "SUPABASE_SERVICE_ROLE_KEY",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "@/lib/supabase/server",
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file);

    for (const pat of secretPatterns) {
      assert.equal(
        pat.re.test(content),
        false,
        `Potential hardcoded secret (${pat.name}) found in ${rel}`,
      );
    }

    const isClientModule = /^\s*["']use client["'];/m.test(content);
    if (isClientModule) {
      for (const token of serverOnlyTokens) {
        assert.equal(
          content.includes(token),
          false,
          `Server-only token "${token}" must not appear in client module ${rel}`,
        );
      }
    }
  }
});

test(".env.example only documents active variables and never prefixes server secrets with NEXT_PUBLIC_", () => {
  const envExample = fs.readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
  assert.equal(envExample.includes("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"), false);
  assert.equal(envExample.includes("NEXT_PUBLIC_RAZORPAY_KEY_ID"), false);
  assert.equal(envExample.includes("NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY"), false);
  assert.equal(envExample.includes("NEXT_PUBLIC_RAZORPAY_KEY_SECRET"), false);
  assert.match(envExample, /^SUPABASE_SERVICE_ROLE_KEY=/m);
  assert.match(envExample, /^RAZORPAY_KEY_ID=/m);
  assert.match(envExample, /^RAZORPAY_KEY_SECRET=/m);
  assert.match(envExample, /^RAZORPAY_WEBHOOK_SECRET=/m);
});
