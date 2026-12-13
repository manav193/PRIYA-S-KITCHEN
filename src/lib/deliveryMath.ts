/**
 * Haversine distance calculation and delivery slab / free-delivery evaluation
 * for Priya's Kitchen (Dilsukhnagar, Hyderabad — 17.3688, 78.5247).
 */
import type { DeliverySlab, Settings } from "@/types/database";
import { formatINR } from "@/lib/format";

const EARTH_RADIUS_KM = 6371;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Computes straight-line surface distance in kilometres between two WGS84
 * coordinates using the Haversine formula, rounded to 2 decimal places.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lng2)
  ) {
    return Number.POSITIVE_INFINITY;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return round2(EARTH_RADIUS_KM * c);
}

export interface DeliveryEvaluation {
  deliverable: boolean;
  deliveryFee: number;
  minOrderRequired: number;
  reason: string;
}

function findMatchingSlab(distanceKm: number, slabs: DeliverySlab[]): DeliverySlab | null {
  if (!Array.isArray(slabs) || slabs.length === 0) return null;

  const sorted = [...slabs].sort((a, b) => a.min_km - b.min_km);
  const exact = sorted.find(
    (slab) => distanceKm >= slab.min_km && distanceKm <= slab.max_km,
  );
  if (exact) return exact;

  // Fallback for fractional rounding gaps between slabs
  const nextUp = sorted.find((slab) => distanceKm <= slab.max_km);
  return nextUp ?? sorted[sorted.length - 1] ?? null;
}

/**
 * Evaluates whether an address at `distanceKm` from the restaurant can be
 * served for `subtotal`, returning the applicable delivery fee and minimum
 * order threshold.
 */
export function evaluateDelivery(
  distanceKm: number,
  subtotal: number,
  settings: Pick<
    Settings,
    "max_delivery_radius_km" | "free_delivery_above" | "delivery_slabs"
  >,
): DeliveryEvaluation {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) {
    return {
      deliverable: false,
      deliveryFee: 0,
      minOrderRequired: 0,
      reason: "Please pin a valid delivery location on the map.",
    };
  }

  if (distanceKm > settings.max_delivery_radius_km) {
    return {
      deliverable: false,
      deliveryFee: 0,
      minOrderRequired: 0,
      reason: `Location is ${distanceKm.toFixed(1)} km away, outside our ${settings.max_delivery_radius_km} km delivery radius. You can still place a Self-Pickup / Takeaway order.`,
    };
  }

  const matchedSlab = findMatchingSlab(distanceKm, settings.delivery_slabs);
  const minOrderRequired = matchedSlab?.min_order ?? 0;
  const slabFee = matchedSlab?.fee ?? 0;
  const qualifiesForFree =
    settings.free_delivery_above > 0 && subtotal >= settings.free_delivery_above;
  const deliveryFee = qualifiesForFree ? 0 : slabFee;

  if (subtotal < minOrderRequired) {
    const shortfall = Math.ceil(minOrderRequired - subtotal);
    return {
      deliverable: false,
      deliveryFee,
      minOrderRequired,
      reason: `Minimum order for ${distanceKm.toFixed(1)} km is ${formatINR(minOrderRequired)}. Add ${formatINR(shortfall)} more to proceed.`,
    };
  }

  return {
    deliverable: true,
    deliveryFee,
    minOrderRequired,
    reason:
      deliveryFee === 0
        ? qualifiesForFree
          ? `Free delivery unlocked (orders above ${formatINR(settings.free_delivery_above)}).`
          : `Complimentary delivery within ${matchedSlab?.max_km ?? settings.max_delivery_radius_km} km.`
        : `Delivery charge of ${formatINR(deliveryFee)} applies for ${distanceKm.toFixed(1)} km.`,
  };
}
