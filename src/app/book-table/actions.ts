"use server";

import { ALL_RESERVATION_SLOTS } from "@/lib/constants";
import { getISTDateString } from "@/lib/storeStatus";
import { createPublicClient } from "@/lib/supabase/server";
import { SEATING_ZONES, type Reservation, type SeatingZone } from "@/types/database";

export interface SubmitReservationInput {
  customer_name: string;
  phone: string;
  email?: string;
  reservation_date: string;
  time_slot: string;
  guests: number;
  seating_zone: SeatingZone;
  special_requests?: string;
}

export type SubmitReservationResult =
  | {
      ok: true;
      bookingCode: string;
      persistedToSupabase: boolean;
      reservation: Reservation;
    }
  | {
      ok: false;
      error: string;
    };

export async function submitReservationAction(
  input: SubmitReservationInput,
): Promise<SubmitReservationResult> {
  const name = input.customer_name.trim();
  if (name.length < 2 || name.length > 80) {
    return { ok: false, error: "Please enter your full name (2–80 characters)." };
  }

  const normalizedPhone = input.phone.trim();
  const digitsOnly = normalizedPhone.replace(/\D/g, "");
  if (digitsOnly.length < 10 || normalizedPhone.length > 16) {
    return { ok: false, error: "Please enter a valid 10-digit mobile number." };
  }

  const email = input.email?.trim() ? input.email.trim() : null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Please enter a valid email address or leave it blank." };
  }

  const todayIST = getISTDateString();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.reservation_date) || input.reservation_date < todayIST) {
    return { ok: false, error: "Please choose today or an upcoming reservation date." };
  }

  if (!ALL_RESERVATION_SLOTS.includes(input.time_slot)) {
    return { ok: false, error: "Please select one of our available dining time slots." };
  }

  const guests = Math.floor(Number(input.guests));
  if (!Number.isFinite(guests) || guests < 1 || guests > 20) {
    return { ok: false, error: "Party size must be between 1 and 20 guests." };
  }

  if (!SEATING_ZONES.includes(input.seating_zone)) {
    return { ok: false, error: "Please select a valid seating zone." };
  }

  const specialRequests = input.special_requests?.trim()
    ? input.special_requests.trim().slice(0, 500)
    : null;

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const reservation: Reservation = {
    id,
    customer_name: name,
    phone: normalizedPhone,
    email,
    reservation_date: input.reservation_date,
    time_slot: input.time_slot,
    guests,
    seating_zone: input.seating_zone,
    special_requests: specialRequests,
    status: "pending",
    created_at: createdAt,
  };

  const bookingCode = `PK-${id.slice(0, 8).toUpperCase()}`;

  const supabase = createPublicClient();
  if (!supabase) {
    return {
      ok: true,
      bookingCode,
      persistedToSupabase: false,
      reservation,
    };
  }

  // Insert without `.select()` so anonymous visitors succeed under strict RLS
  // without needing public SELECT privileges on PII in `reservations`.
  const { error } = await supabase.from("reservations").insert({
    id,
    customer_name: reservation.customer_name,
    phone: reservation.phone,
    email: reservation.email,
    reservation_date: reservation.reservation_date,
    time_slot: reservation.time_slot,
    guests: reservation.guests,
    seating_zone: reservation.seating_zone,
    special_requests: reservation.special_requests,
    status: "pending",
  });

  if (error) {
    return {
      ok: false,
      error: "We could not save your reservation right now. Please try again or call our desk directly.",
    };
  }

  return {
    ok: true,
    bookingCode,
    persistedToSupabase: true,
    reservation,
  };
}
