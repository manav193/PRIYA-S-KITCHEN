"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CreditCard,
  Crosshair,
  Loader2,
  Lock,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Store,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useActiveCoupons, useSettings, useStoreStatus } from "@/context/SettingsContext";
import { evaluateCoupon } from "@/lib/coupons";
import { calculateDistanceKm, evaluateDelivery } from "@/lib/deliveryMath";
import { readDemoStore, writeDemoStore } from "@/lib/demoStore";
import { mockOrders } from "@/lib/mockData";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { cn, formatINR, formatINRPrecise } from "@/lib/format";
import VegMark from "@/components/ui/VegMark";
import type { Order } from "@/types/database";

interface NeighborhoodPreset {
  id: string;
  name: string;
  areaHint: string;
  lat: number;
  lng: number;
}

const HYDERABAD_PRESETS: NeighborhoodPreset[] = [
  {
    id: "dilsukhnagar",
    name: "Dilsukhnagar",
    areaHint: "1.2 km • Near Metro & Bus Stand",
    lat: 17.3765,
    lng: 78.5326,
  },
  {
    id: "malakpet",
    name: "Malakpet",
    areaHint: "2.9 km • Race Course / TV Tower",
    lat: 17.3788,
    lng: 78.4995,
  },
  {
    id: "kothapet",
    name: "Kothapet",
    areaHint: "3.4 km • Fruit Market / Chaitanyapuri",
    lat: 17.3712,
    lng: 78.5566,
  },
  {
    id: "lb-nagar",
    name: "LB Nagar",
    areaHint: "5.2 km • Ring Road Circle",
    lat: 17.3457,
    lng: 78.5675,
  },
  {
    id: "nagole",
    name: "Nagole",
    areaHint: "6.8 km • Uppal / Inner Ring Road",
    lat: 17.378,
    lng: 78.5878,
  },
  {
    id: "jubilee-hills",
    name: "Jubilee Hills",
    areaHint: "14.5 km • Out-of-range test",
    lat: 17.4328,
    lng: 78.4055,
  },
];

interface GoogleMapApi {
  maps: {
    Map: new (
      el: HTMLElement,
      opts: {
        center: { lat: number; lng: number };
        zoom: number;
        disableDefaultUI?: boolean;
        zoomControl?: boolean;
      },
    ) => {
      setCenter: (pos: { lat: number; lng: number }) => void;
      addListener: (event: string, cb: (e: { latLng?: { lat: () => number; lng: () => number } }) => void) => void;
    };
    Marker: new (opts: {
      position: { lat: number; lng: number };
      map: unknown;
      draggable?: boolean;
      title?: string;
    }) => {
      setPosition: (pos: { lat: number; lng: number }) => void;
      addListener: (event: string, cb: () => void) => void;
      getPosition: () => { lat: () => number; lng: () => number } | null;
    };
    places?: {
      Autocomplete: new (
        input: HTMLInputElement,
        opts?: { componentRestrictions?: { country: string }; fields?: string[] },
      ) => {
        addListener: (event: string, cb: () => void) => void;
        getPlace: () => {
          formatted_address?: string;
          geometry?: { location?: { lat: () => number; lng: () => number } };
        };
      };
    };
  };
}

interface RazorpayWindow extends Window {
  google?: GoogleMapApi;
  Razorpay?: new (options: {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    prefill?: { name?: string; contact?: string };
    theme?: { color?: string };
    handler: (response: {
      razorpay_payment_id: string;
      razorpay_order_id: string;
      razorpay_signature: string;
    }) => void;
    modal?: { ondismiss?: () => void };
  }) => { open: () => void };
}

interface CreateOrderResponse {
  demoMode: boolean;
  keyId?: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  orderSummary: {
    orderType: "online_delivery" | "takeaway";
    customerName: string;
    customerPhone: string;
    deliveryAddress: string | null;
    deliveryLat: number | null;
    deliveryLng: number | null;
    distanceKm: number | null;
    items: Array<{
      item_id: string;
      variant_label: string;
      qty: number;
      notes: string;
    }>;
    subtotal: number;
    discount: number;
    appliedCouponCode: string | null;
    cgst: number;
    sgst: number;
    deliveryFee: number;
    packagingFee: number;
    grandTotal: number;
  };
}

function loadExternalScript(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default function CheckoutFlow() {
  const router = useRouter();
  const settings = useSettings();
  const activeCoupons = useActiveCoupons();
  const status = useStoreStatus();
  const {
    lines,
    subtotal,
    appliedCouponCode,
    applyCouponCode,
    clearCart,
    isHydrated,
  } = useCart();

  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? "";

  // Form state
  const [orderType, setOrderType] = useState<"online_delivery" | "takeaway">("online_delivery");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [houseFlat, setHouseFlat] = useState("");
  const [landmark, setLandmark] = useState("");
  const [selectedPresetId, setSelectedPresetId] = useState<string>("dilsukhnagar");
  const [pinCoords, setPinCoords] = useState<{ lat: number; lng: number }>({
    lat: HYDERABAD_PRESETS[0].lat,
    lng: HYDERABAD_PRESETS[0].lng,
  });
  const [pinnedLabel, setPinnedLabel] = useState<string>(HYDERABAD_PRESETS[0].name);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Google Maps refs (used only when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is configured)
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const autocompleteInputRef = useRef<HTMLInputElement | null>(null);
  const mapMarkerRef = useRef<{
    map: { setCenter: (pos: { lat: number; lng: number }) => void };
    marker: { setPosition: (pos: { lat: number; lng: number }) => void };
  } | null>(null);
  const [mapsReady, setMapsReady] = useState(false);

  // Promo input
  const [promoInput, setPromoInput] = useState("");
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);

  // Checkout / Payment state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [demoModal, setDemoModal] = useState<CreateOrderResponse | null>(null);
  const [demoMethod, setDemoMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [verifying, setVerifying] = useState(false);

  /* ------------------------------------------------------------------ */
  /* Google Maps Places Autocomplete + Draggable Pin                    */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!googleMapsApiKey || orderType !== "online_delivery") return;
    let active = true;

    loadExternalScript(
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsApiKey)}&libraries=places`,
    ).then((loaded) => {
      if (!active || !loaded) return;
      const w = window as RazorpayWindow;
      const g = w.google?.maps;
      if (!g || !mapContainerRef.current) return;

      const map = new g.Map(mapContainerRef.current, {
        center: pinCoords,
        zoom: 14,
        disableDefaultUI: true,
        zoomControl: true,
      });

      const marker = new g.Marker({
        position: pinCoords,
        map,
        draggable: true,
        title: "Drag to your delivery gate",
      });

      marker.addListener("dragend", () => {
        const pos = marker.getPosition();
        if (pos) {
          setPinCoords({ lat: pos.lat(), lng: pos.lng() });
          setPinnedLabel("Pinned map location");
        }
      });

      map.addListener("click", (ev) => {
        if (ev.latLng) {
          const next = { lat: ev.latLng.lat(), lng: ev.latLng.lng() };
          marker.setPosition(next);
          setPinCoords(next);
          setPinnedLabel("Pinned map location");
        }
      });

      if (autocompleteInputRef.current && g.places?.Autocomplete) {
        const ac = new g.places.Autocomplete(autocompleteInputRef.current, {
          componentRestrictions: { country: "in" },
          fields: ["formatted_address", "geometry"],
        });
        ac.addListener("place_changed", () => {
          const place = ac.getPlace();
          const loc = place.geometry?.location;
          if (loc) {
            const next = { lat: loc.lat(), lng: loc.lng() };
            marker.setPosition(next);
            map.setCenter(next);
            setPinCoords(next);
            if (place.formatted_address) {
              setPinnedLabel(place.formatted_address);
            }
          }
        });
      }

      mapMarkerRef.current = { map, marker };
      setMapsReady(true);
    });

    return () => {
      active = false;
    };
    // Intentionally initialize once per delivery view when key is available
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleMapsApiKey, orderType]);

  const updateMapPin = (lat: number, lng: number, label: string) => {
    setPinCoords({ lat, lng });
    setPinnedLabel(label);
    if (mapMarkerRef.current) {
      mapMarkerRef.current.marker.setPosition({ lat, lng });
      mapMarkerRef.current.map.setCenter({ lat, lng });
    }
  };

  const handleUseGps = () => {
    setGpsError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("GPS geolocation is not supported in this browser.");
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        setSelectedPresetId("gps");
        updateMapPin(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
          "Current GPS Location",
        );
      },
      (err) => {
        setGpsLoading(false);
        setGpsError(
          err.code === 1
            ? "Location permission denied. Pick a Hyderabad neighbourhood below."
            : "Could not detect GPS signal. Choose a neighbourhood below.",
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  /* ------------------------------------------------------------------ */
  /* Distance, Delivery Fee, Coupons & GST Summary                      */
  /* ------------------------------------------------------------------ */
  const distanceKm = useMemo(
    () =>
      orderType === "online_delivery"
        ? calculateDistanceKm(settings.lat, settings.lng, pinCoords.lat, pinCoords.lng)
        : 0,
    [orderType, settings.lat, settings.lng, pinCoords.lat, pinCoords.lng],
  );

  const deliveryEval = useMemo(
    () =>
      orderType === "online_delivery"
        ? evaluateDelivery(distanceKm, subtotal, settings)
        : {
            deliverable: true,
            deliveryFee: 0,
            minOrderRequired: 0,
            reason: "Self-pickup from Dilsukhnagar counter — ₹0 delivery fee.",
          },
    [orderType, distanceKm, subtotal, settings],
  );

  const couponEval = appliedCouponCode
    ? evaluateCoupon(appliedCouponCode, subtotal, activeCoupons)
    : null;
  const discountAmount = couponEval?.valid ? couponEval.discountAmount : 0;

  const taxableSubtotal = round2(Math.max(0, subtotal - discountAmount));
  const halfGstRate = Math.max(0, settings.gst_percent) / 2;
  const cgst = round2((taxableSubtotal * halfGstRate) / 100);
  const sgst = round2((taxableSubtotal * halfGstRate) / 100);
  const packagingFee = round2(Math.max(0, settings.packaging_fee));
  const deliveryFee = orderType === "online_delivery" ? deliveryEval.deliveryFee : 0;
  const grandTotal = round2(taxableSubtotal + cgst + sgst + deliveryFee + packagingFee);

  const freeDeliveryUnlocked =
    orderType === "online_delivery" &&
    settings.free_delivery_above > 0 &&
    subtotal >= settings.free_delivery_above;

  const isAccepting = status?.isAcceptingOnlineOrders ?? false;
  const statusLoaded = status !== null;

  /* ------------------------------------------------------------------ */
  /* Verification & Redirect Handler                                    */
  /* ------------------------------------------------------------------ */
  const finalizeVerifiedPayment = async (
    payload: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    },
    orderSummary: CreateOrderResponse["orderSummary"],
  ) => {
    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/checkout/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          orderSummary,
        }),
      });

      const data = (await res.json()) as {
        verified?: boolean;
        demoMode?: boolean;
        order?: Order;
        error?: string;
      };

      if (!res.ok || !data.verified || !data.order) {
        setErrorMsg(data.error || "Payment verification failed. Please contact support.");
        return;
      }

      // Persist into demoStore.ts when running without Supabase keys
      if (!isSupabaseConfigured) {
        const existingOrders = readDemoStore().orders ?? mockOrders;
        writeDemoStore({ orders: [data.order, ...existingOrders] });
      }

      clearCart();
      setDemoModal(null);
      router.push(`/track-order?order=${encodeURIComponent(data.order.order_number)}`);
    } catch {
      setErrorMsg("Network error while verifying payment. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Initiate Prepaid Order                                             */
  /* ------------------------------------------------------------------ */
  const handleCheckoutSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isAccepting) {
      setErrorMsg(status?.statusLabel ?? "Online ordering is currently closed.");
      return;
    }

    if (customerName.trim().length < 2) {
      setErrorMsg("Please enter your full name.");
      return;
    }

    const digits = customerPhone.replace(/\D/g, "");
    if (digits.length < 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }

    let combinedAddress: string | null = null;
    if (orderType === "online_delivery") {
      if (houseFlat.trim().length < 5) {
        setErrorMsg("Please enter your House / Flat No. and Street.");
        return;
      }
      if (!deliveryEval.deliverable) {
        setErrorMsg(deliveryEval.reason);
        return;
      }
      combinedAddress = [
        houseFlat.trim(),
        landmark.trim() ? `Near ${landmark.trim()}` : "",
        pinnedLabel && pinnedLabel !== "Pinned map location" ? pinnedLabel : "",
      ]
        .filter(Boolean)
        .join(", ");
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderType,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryAddress: combinedAddress,
          deliveryLat: orderType === "online_delivery" ? pinCoords.lat : null,
          deliveryLng: orderType === "online_delivery" ? pinCoords.lng : null,
          couponCode: couponEval?.valid ? couponEval.coupon.code : null,
          items: lines.map((l) => ({
            menuItemId: l.menuItemId,
            variantLabel: l.variantLabel,
            quantity: l.quantity,
            instructions: l.instructions,
          })),
        }),
      });

      const data = (await res.json()) as CreateOrderResponse & { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to create prepaid order.");
        return;
      }

      if (data.demoMode) {
        setDemoModal(data);
        return;
      }

      // Live Razorpay Checkout
      const loaded = await loadExternalScript("https://checkout.razorpay.com/v1/checkout.js");
      const w = window as RazorpayWindow;
      if (!loaded || !w.Razorpay || !data.keyId) {
        setErrorMsg("Could not load Razorpay checkout. Please check your connection.");
        return;
      }

      const rzp = new w.Razorpay({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency || "INR",
        name: settings.restaurant_name,
        description:
          orderType === "online_delivery"
            ? "Prepaid Online Delivery Order"
            : "Prepaid Self-Takeaway Order",
        order_id: data.razorpayOrderId,
        prefill: {
          name: customerName.trim(),
          contact: customerPhone.trim(),
        },
        theme: { color: "#B45309" },
        handler: async (rpResponse) => {
          await finalizeVerifiedPayment(
            {
              razorpay_order_id: rpResponse.razorpay_order_id,
              razorpay_payment_id: rpResponse.razorpay_payment_id,
              razorpay_signature: rpResponse.razorpay_signature,
            },
            data.orderSummary,
          );
        },
      });
      rzp.open();
    } catch {
      setErrorMsg("Network error while starting checkout. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------------------------------------------ */
  /* Empty / Hydrating Guard                                            */
  /* ------------------------------------------------------------------ */
  if (!isHydrated) {
    return (
      <div className="border border-line bg-card p-12 text-center text-sm text-muted">
        Loading your bag...
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl border border-line bg-card p-10 text-center sm:p-14">
        <ShoppingBag className="mx-auto h-7 w-7 text-brass" strokeWidth={1.5} aria-hidden="true" />
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
          Empty Bag
        </p>
        <h2 className="display mt-2 text-3xl text-ink sm:text-4xl">
          Add dishes before checking out
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Your order bag is currently empty. Browse our Dum Biryanis, Pulaos, Curries and Starters
          to start an online order.
        </p>
        <Link href="/menu" className="btn btn-primary mt-7">
          Explore the Menu
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <>
      <form onSubmit={handleCheckoutSubmit} className="grid gap-10 lg:grid-cols-12 lg:items-start" noValidate>
        {/* ============================================================== */}
        {/* LEFT COLUMN: Order Mode, Contact & Delivery Location           */}
        {/* ============================================================== */}
        <div className="space-y-8 lg:col-span-7">
          {/* Store Status Closed Alert */}
          {statusLoaded && !isAccepting && (
            <div
              className="flex items-start gap-3 border border-red-900/30 bg-red-950/[0.04] p-4 text-sm text-red-950"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-800" />
              <div>
                <p className="font-semibold">{status.statusLabel}</p>
                <p className="mt-0.5 text-xs text-muted">
                  Online prepaid orders are accepted during Lunch ({status.lunchWindowLabel}) and
                  Dinner ({status.dinnerWindowLabel}) up to {settings.order_cutoff_mins} mins before
                  closing.
                </p>
              </div>
            </div>
          )}

          {/* 1. Order Type Toggle */}
          <section className="border border-line bg-card p-6 sm:p-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Step 01 &middot; Fulfilment Mode
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
              How would you like your order?
            </h2>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setOrderType("online_delivery");
                  setErrorMsg(null);
                }}
                aria-pressed={orderType === "online_delivery"}
                className={cn(
                  "flex items-start gap-3.5 border p-4 text-left transition-colors",
                  orderType === "online_delivery"
                    ? "border-brass bg-brass-tint"
                    : "border-line-strong bg-card hover:border-ink",
                )}
              >
                <Truck
                  className={cn(
                    "mt-0.5 h-5 w-5 shrink-0",
                    orderType === "online_delivery" ? "text-brass" : "text-muted",
                  )}
                  strokeWidth={1.75}
                />
                <div>
                  <p className="font-serif text-lg font-medium text-ink">
                    Online Delivery (via Rapido)
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Direct door delivery up to {settings.max_delivery_radius_km} km from
                    Dilsukhnagar.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOrderType("takeaway");
                  setErrorMsg(null);
                }}
                aria-pressed={orderType === "takeaway"}
                className={cn(
                  "flex items-start gap-3.5 border p-4 text-left transition-colors",
                  orderType === "takeaway"
                    ? "border-brass bg-brass-tint"
                    : "border-line-strong bg-card hover:border-ink",
                )}
              >
                <Store
                  className={cn(
                    "mt-0.5 h-5 w-5 shrink-0",
                    orderType === "takeaway" ? "text-brass" : "text-muted",
                  )}
                  strokeWidth={1.75}
                />
                <div>
                  <p className="font-serif text-lg font-medium text-ink">
                    Self-Takeaway (Pickup)
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Skip delivery charges &amp; pick up fresh from our Dilsukhnagar counter.
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* 2. Customer Details */}
          <section className="border border-line bg-card p-6 sm:p-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Step 02 &middot; Contact Details
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
              Who is ordering?
            </h2>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="chk-name" className="label">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Karthik Goud"
                  className="field"
                />
              </div>

              <div>
                <label htmlFor="chk-phone" className="label">
                  10-Digit Mobile Number *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98480 00000"
                  className="field"
                />
              </div>
            </div>
          </section>

          {/* 3. Delivery Location Picker & Address (Only for Online Delivery) */}
          {orderType === "online_delivery" && (
            <section className="border border-line bg-card p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                    Step 03 &middot; Pin &amp; Address
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
                    Delivery Location in Hyderabad
                  </h2>
                </div>

                {/* Live Distance & Fee Badge */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 border border-line bg-cream px-3 py-1.5 text-xs font-semibold tabular-nums text-ink">
                    <MapPin className="h-3.5 w-3.5 text-brass" />
                    {distanceKm.toFixed(1)} km away
                  </span>
                  {deliveryEval.deliverable ? (
                    freeDeliveryUnlocked || deliveryFee === 0 ? (
                      <span className="inline-flex items-center gap-1 border border-emerald-700/35 bg-emerald-950/[0.06] px-3 py-1.5 text-xs font-semibold text-emerald-900">
                        <Check className="h-3.5 w-3.5" />
                        FREE Delivery
                      </span>
                    ) : (
                      <span className="border border-brass/35 bg-brass-tint px-3 py-1.5 text-xs font-semibold tabular-nums text-brass">
                        Fee: {formatINR(deliveryFee)}
                      </span>
                    )
                  ) : (
                    <span className="border border-red-900/35 bg-red-950/[0.06] px-3 py-1.5 text-xs font-semibold text-red-900">
                      Unavailable
                    </span>
                  )}
                </div>
              </div>

              {/* Google Maps Mode OR Demo Neighborhood Presets + GPS */}
              <div className="mt-5 space-y-4">
                {googleMapsApiKey ? (
                  <div className="space-y-3">
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        ref={autocompleteInputRef}
                        type="text"
                        placeholder="Search your apartment, road or landmark in Hyderabad..."
                        className="field flex-1"
                      />
                      <button
                        type="button"
                        onClick={handleUseGps}
                        disabled={gpsLoading}
                        className="btn btn-outline shrink-0 px-4"
                      >
                        {gpsLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Crosshair className="h-4 w-4 text-brass" />
                        )}
                        Use Current GPS
                      </button>
                    </div>
                    <div
                      ref={mapContainerRef}
                      className="h-64 w-full border border-line bg-sand"
                      aria-label="Interactive delivery pin map"
                    />
                    {!mapsReady && (
                      <p className="text-xs text-subtle">Loading interactive delivery map...</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-muted">
                        Select your Hyderabad neighbourhood or detect GPS (maps key not configured):
                      </p>
                      <button
                        type="button"
                        onClick={handleUseGps}
                        disabled={gpsLoading}
                        className="inline-flex h-9 items-center gap-1.5 border border-ink bg-cream px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink hover:bg-ink hover:text-cream"
                      >
                        {gpsLoading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Crosshair className="h-3.5 w-3.5 text-brass" />
                        )}
                        Use Current GPS
                      </button>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {HYDERABAD_PRESETS.map((preset) => {
                        const selected = selectedPresetId === preset.id;
                        const isOut = preset.id === "jubilee-hills";
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setSelectedPresetId(preset.id);
                              setGpsError(null);
                              updateMapPin(preset.lat, preset.lng, preset.name);
                            }}
                            aria-pressed={selected}
                            className={cn(
                              "flex flex-col items-start border p-3 text-left transition-colors",
                              selected
                                ? isOut
                                  ? "border-red-800 bg-red-950/[0.04]"
                                  : "border-brass bg-brass-tint"
                                : "border-line-strong bg-cream/40 hover:border-ink",
                            )}
                          >
                            <span className="font-serif text-base font-semibold text-ink">
                              {preset.name}
                            </span>
                            <span className="mt-0.5 text-[11px] text-muted">{preset.areaHint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {gpsError && (
                  <p className="text-xs font-medium text-amber-900">{gpsError}</p>
                )}

                {/* Out-of-radius / min-order block with 1-tap Switch to Self-Takeaway */}
                {!deliveryEval.deliverable ? (
                  <div
                    className="border border-red-900/35 bg-red-950/[0.04] p-4"
                    role="alert"
                  >
                    <p className="text-sm font-semibold text-red-950">
                      Delivery unavailable for this pin
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-red-900">
                      {deliveryEval.reason}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderType("takeaway");
                        setErrorMsg(null);
                      }}
                      className="btn btn-primary mt-3 h-9 px-4 text-[11px]"
                    >
                      <Store className="h-3.5 w-3.5" />
                      Switch to Self-Takeaway (₹0 Fee)
                    </button>
                  </div>
                ) : (
                  <p className="border-l-2 border-brass/50 pl-3 text-xs text-muted">
                    {deliveryEval.reason}
                  </p>
                )}

                {/* House/Flat & Landmark Inputs */}
                <div className="grid gap-4 pt-2 sm:grid-cols-2">
                  <div>
                    <label htmlFor="chk-house" className="label">
                      House / Flat No. &amp; Street *
                    </label>
                    <input
                      id="chk-house"
                      type="text"
                      required
                      value={houseFlat}
                      onChange={(e) => setHouseFlat(e.target.value)}
                      placeholder="e.g. Flat 302, Sai Nivas, Road No. 2"
                      className="field"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-landmark" className="label">
                      Landmark
                    </label>
                    <input
                      id="chk-landmark"
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g. Near Metro Pillar A1542"
                      className="field"
                    />
                  </div>
                </div>
              </div>
            </section>
          )}

          {orderType === "takeaway" && (
            <section className="border border-line bg-sand/50 p-6 sm:p-7">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                Pickup Address
              </p>
              <h2 className="mt-1 font-serif text-2xl font-medium text-ink">
                {settings.restaurant_name} &mdash; Express Counter
              </h2>
              <p className="mt-2 text-sm text-muted">{settings.address}</p>
              <p className="mt-2 text-xs text-subtle">
                Your order starts preparing immediately upon Razorpay prepaid confirmation. Show your
                Order Number (<span className="font-mono">PK...</span>) at the pickup desk.
              </p>
            </section>
          )}
        </div>

        {/* ============================================================== */}
        {/* RIGHT COLUMN: Itemized GST Bill, Promo & Strictly Prepaid CTA  */}
        {/* ============================================================== */}
        <aside className="space-y-5 lg:col-span-5 lg:sticky lg:top-24">
          <div className="border border-line bg-card p-6 sm:p-7">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                  Order Summary
                </p>
                <h2 className="font-serif text-2xl font-medium text-ink">
                  Your Dishes ({lines.reduce((s, l) => s + l.quantity, 0)})
                </h2>
              </div>
              <Link
                href="/menu"
                className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.14em] text-brass underline"
              >
                <ArrowLeft className="h-3 w-3" />
                Edit Bag
              </Link>
            </div>

            <ul className="max-h-64 divide-y divide-line overflow-y-auto py-2">
              {lines.map((line) => (
                <li key={line.key} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="flex items-start gap-2">
                    <VegMark isVeg={line.is_veg} size={13} className="mt-1" />
                    <div>
                      <p className="font-medium text-ink">
                        {line.quantity} &times; {line.name}
                        {line.variantLabel !== "Standard" && (
                          <span className="ml-1.5 border border-brass/30 bg-brass-tint px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brass">
                            {line.variantLabel}
                          </span>
                        )}
                      </p>
                      {line.instructions && (
                        <p className="mt-0.5 text-xs italic text-muted">
                          &ldquo;{line.instructions}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {formatINR(line.price * line.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Promo Code Control */}
            <div className="mt-3 border border-line bg-cream/60 p-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
                  <Tag className="h-3.5 w-3.5 text-brass" />
                  Promo Code
                </span>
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

              {couponEval?.valid ? (
                <p className="mt-2 text-xs font-medium text-emerald-900">
                  <span className="font-mono font-bold">{couponEval.coupon.code}</span> applied
                  &mdash; saving {formatINR(discountAmount)}.
                </p>
              ) : (
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      setPromoFeedback(null);
                    }}
                    placeholder="PRIYA15 or FAMILY100"
                    className="h-9 flex-1 border border-line-strong bg-card px-2.5 font-mono text-xs uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const check = evaluateCoupon(promoInput, subtotal, activeCoupons);
                      if (!check.valid) {
                        setPromoFeedback(check.reason);
                        return;
                      }
                      applyCouponCode(check.coupon.code);
                      setPromoInput("");
                      setPromoFeedback(null);
                    }}
                    className="h-9 border border-ink bg-ink px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-cream hover:bg-brass hover:border-brass"
                  >
                    Apply
                  </button>
                </div>
              )}
              {promoFeedback && <p className="mt-1.5 text-[11px] text-red-800">{promoFeedback}</p>}
            </div>

            {/* GST & Grand Total Breakdown */}
            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-xs text-muted">
              <div className="flex justify-between">
                <dt>Item Subtotal</dt>
                <dd className="font-medium tabular-nums text-ink">{formatINRPrecise(subtotal)}</dd>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <dt className="font-medium">Promo Discount</dt>
                  <dd className="font-semibold tabular-nums">
                    &minus;{formatINRPrecise(discountAmount)}
                  </dd>
                </div>
              )}

              <div className="flex justify-between">
                <dt>
                  Delivery{" "}
                  {orderType === "online_delivery" ? `(${distanceKm.toFixed(1)} km)` : "(Pickup)"}
                </dt>
                <dd className="tabular-nums">
                  {deliveryFee === 0 ? (
                    <span className="font-semibold text-emerald-800">FREE</span>
                  ) : (
                    formatINRPrecise(deliveryFee)
                  )}
                </dd>
              </div>

              <div className="flex justify-between">
                <dt>Hygienic Packaging</dt>
                <dd className="tabular-nums">{formatINRPrecise(packagingFee)}</dd>
              </div>

              <div className="flex justify-between">
                <dt>CGST ({halfGstRate.toFixed(1)}%)</dt>
                <dd className="tabular-nums">{formatINRPrecise(cgst)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>SGST ({halfGstRate.toFixed(1)}%)</dt>
                <dd className="tabular-nums">{formatINRPrecise(sgst)}</dd>
              </div>

              <div className="flex items-baseline justify-between border-t border-line pt-3 text-base font-semibold text-ink">
                <dt>Grand Total (Prepaid)</dt>
                <dd className="font-serif text-3xl tabular-nums">
                  {formatINRPrecise(grandTotal)}
                </dd>
              </div>
            </dl>

            {/* STRICTLY PREPAID ONLY Notice */}
            <div className="mt-5 border border-brass/30 bg-brass-tint p-3.5 text-xs leading-relaxed text-ink">
              <div className="flex items-center gap-2 font-semibold text-brass">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>100% Prepaid Only &bull; UPI, Cards &amp; Netbanking</span>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                Cash on Delivery is disabled to ensure contactless Rapido dispatch and zero handi
                wastage.
              </p>
            </div>

            {errorMsg && (
              <div
                className="mt-4 border border-red-900/35 bg-red-950/[0.05] px-3.5 py-2.5 text-xs font-medium text-red-900"
                role="alert"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={
                submitting ||
                !statusLoaded ||
                !isAccepting ||
                (orderType === "online_delivery" && !deliveryEval.deliverable)
              }
              className="btn btn-primary mt-5 w-full"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Prepaid Order...
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  Pay {formatINRPrecise(grandTotal)} via Razorpay
                </>
              )}
            </button>
          </div>
        </aside>
      </form>

      {/* ================================================================ */}
      {/* Simulated Razorpay Prepaid Checkout (Demo Mode Modal)            */}
      {/* ================================================================ */}
      {demoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-rzp-title"
        >
          <div className="w-full max-w-md border border-line bg-card">
            {/* Header */}
            <div className="flex items-center justify-between bg-ink px-6 py-5 text-cream">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E3B988]">
                  Razorpay Prepaid Checkout (Demo)
                </p>
                <h3 id="demo-rzp-title" className="mt-1 font-serif text-2xl font-medium">
                  {settings.restaurant_name}
                </h3>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-[0.16em] text-cream/60">Payable</p>
                <p className="font-serif text-2xl font-semibold tabular-nums text-[#E3B988]">
                  {formatINRPrecise(demoModal.orderSummary.grandTotal)}
                </p>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <div className="flex items-center justify-between border-b border-line pb-3 text-xs text-muted">
                <span>Order Ref: {demoModal.razorpayOrderId}</span>
                <button
                  type="button"
                  onClick={() => setDemoModal(null)}
                  className="text-subtle hover:text-ink"
                  aria-label="Cancel demo payment"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <fieldset className="space-y-2.5">
                <legend className="label">Choose Prepaid Method</legend>
                {(
                  [
                    {
                      key: "upi",
                      title: "UPI (GPay / PhonePe / Paytm)",
                      sub: "Instant QR or UPI ID approval",
                      icon: Smartphone,
                    },
                    {
                      key: "card",
                      title: "Credit / Debit Card",
                      sub: "Visa, Mastercard, RuPay",
                      icon: CreditCard,
                    },
                    {
                      key: "netbanking",
                      title: "Netbanking",
                      sub: "HDFC, ICICI, SBI, Axis & more",
                      icon: Building2,
                    },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = demoMethod === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setDemoMethod(m.key)}
                      className={cn(
                        "flex w-full items-center gap-3.5 border p-3.5 text-left transition-colors",
                        active
                          ? "border-brass bg-brass-tint"
                          : "border-line-strong bg-cream/40 hover:border-ink",
                      )}
                    >
                      <Icon
                        className={cn("h-4 w-4 shrink-0", active ? "text-brass" : "text-muted")}
                      />
                      <div>
                        <p className="text-sm font-semibold text-ink">{m.title}</p>
                        <p className="text-[11px] text-muted">{m.sub}</p>
                      </div>
                    </button>
                  );
                })}
              </fieldset>

              <p className="text-[11px] leading-relaxed text-subtle">
                Running in Demo Preview Mode (no live Razorpay charge). Authorizing will call{" "}
                <code className="font-mono">/api/checkout/verify-payment</code> and place your
                order into live tracking.
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => setDemoModal(null)}
                  className="btn btn-outline flex-1"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() =>
                    finalizeVerifiedPayment(
                      {
                        razorpay_order_id: demoModal.razorpayOrderId,
                        razorpay_payment_id: `pay_demo_${demoMethod}_${Date.now()}`,
                        razorpay_signature: "demo_verified_signature",
                      },
                      demoModal.orderSummary,
                    )
                  }
                  className="btn btn-brass flex-1"
                >
                  {verifying ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Authorize Payment"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
