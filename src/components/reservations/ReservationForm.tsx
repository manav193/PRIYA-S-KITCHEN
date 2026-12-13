"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import {
  MAX_ONLINE_GUESTS,
  RESERVATION_SLOTS,
  SEATING_ZONE_DETAILS,
} from "@/lib/constants";
import { SEATING_ZONES, type Reservation, type SeatingZone } from "@/types/database";
import { cn, formatDate, telHref } from "@/lib/format";
import { formatTime12h } from "@/lib/storeStatus";
import { useSettings } from "@/context/SettingsContext";
import { readDemoStore, writeDemoStore } from "@/lib/demoStore";
import { mockReservations } from "@/lib/mockData";
import { submitReservationAction } from "@/app/book-table/actions";

interface ReservationFormProps {
  todayIST: string;
  defaultDateIST: string;
  maxDateIST: string;
}

export default function ReservationForm({
  todayIST,
  defaultDateIST,
  maxDateIST,
}: ReservationFormProps) {
  const settings = useSettings();
  const [isPending, startTransition] = useTransition();

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [reservationDate, setReservationDate] = useState(defaultDateIST);
  const [timeSlot, setTimeSlot] = useState<string>(RESERVATION_SLOTS.Dinner[2]); // 20:00
  const [guests, setGuests] = useState(2);
  const [seatingZone, setSeatingZone] = useState<SeatingZone>("Main Dining");
  const [specialRequests, setSpecialRequests] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [confirmation, setConfirmation] = useState<{
    bookingCode: string;
    reservation: Reservation;
  } | null>(null);

  const handleZoneChange = (zone: SeatingZone) => {
    setSeatingZone(zone);
    if (zone === "Private Lounge" && guests < 6) {
      setGuests(6);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await submitReservationAction({
        customer_name: customerName,
        phone,
        email,
        reservation_date: reservationDate,
        time_slot: timeSlot,
        guests,
        seating_zone: seatingZone,
        special_requests: specialRequests,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (!result.persistedToSupabase) {
        const current = readDemoStore().reservations ?? mockReservations;
        writeDemoStore({ reservations: [result.reservation, ...current] });
      }

      setConfirmation({
        bookingCode: result.bookingCode,
        reservation: result.reservation,
      });
    });
  };

  const resetForAnother = () => {
    setConfirmation(null);
    setSpecialRequests("");
    setError(null);
  };

  /* ------------------------------------------------------------------ */
  /* Instant Confirmation Ticket                                        */
  /* ------------------------------------------------------------------ */
  if (confirmation) {
    const { bookingCode, reservation } = confirmation;
    return (
      <div className="animate-rise-in border border-line bg-card">
        {/* Top brass band */}
        <div className="flex items-center justify-between border-b border-line bg-ink px-6 py-5 text-cream sm:px-9">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#E3B988]">
              Table Reservation Ticket
            </p>
            <p className="mt-1 font-serif text-2xl font-medium">
              {settings.restaurant_name}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-[0.2em] text-cream/60">Booking ID</p>
            <p className="mt-0.5 font-mono text-sm font-semibold tracking-wider text-[#E3B988]">
              {bookingCode}
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-9">
          <div className="flex items-start gap-3.5 border border-emerald-800/20 bg-emerald-950/[0.04] p-4">
            <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center bg-emerald-700 text-white">
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <div className="text-sm leading-relaxed text-ink">
              <p className="font-semibold">
                Thank you, {reservation.customer_name}. Your table request is registered.
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Our maître d&rsquo; holds tables for 15 minutes past the reserved time and will reach
                out on <span className="font-medium text-ink">{reservation.phone}</span> if any
                adjustment is required.
              </p>
            </div>
          </div>

          <dl className="mt-7 grid grid-cols-2 gap-y-6 border-y border-dashed border-line-strong py-6 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Date
              </dt>
              <dd className="mt-1 font-serif text-xl font-medium text-ink">
                {formatDate(`${reservation.reservation_date}T12:00:00+05:30`, {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Time (IST)
              </dt>
              <dd className="mt-1 font-serif text-xl font-medium text-ink">
                {formatTime12h(reservation.time_slot)}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Party Size
              </dt>
              <dd className="mt-1 font-serif text-xl font-medium text-ink">
                {reservation.guests} {reservation.guests === 1 ? "Guest" : "Guests"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Seating Zone
              </dt>
              <dd className="mt-1 font-medium text-ink">{reservation.seating_zone}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Guest Contact
              </dt>
              <dd className="mt-1 font-medium tabular-nums text-ink">{reservation.phone}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Status
              </dt>
              <dd className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-brass">
                <span className="h-1.5 w-1.5 rounded-full bg-brass" aria-hidden="true" />
                Received
              </dd>
            </div>
          </dl>

          {reservation.special_requests && (
            <div className="mt-5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                Kitchen &amp; Table Notes
              </p>
              <p className="mt-1 text-sm italic text-muted">
                &ldquo;{reservation.special_requests}&rdquo;
              </p>
            </div>
          )}

          <p className="mt-5 text-[11px] text-subtle">
            Reference UUID: <span className="font-mono">{reservation.id}</span>
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/menu" className="btn btn-primary">
              Preview the Menu
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button type="button" onClick={resetForAnother} className="btn btn-outline">
              Book Another Table
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Reservation Form                                                   */
  /* ------------------------------------------------------------------ */
  return (
    <form
      onSubmit={handleSubmit}
      className="border border-line bg-card p-6 sm:p-10"
      noValidate
    >
      <div className="border-b border-line pb-6">
        <p className="eyebrow">Table Request</p>
        <h2 className="display mt-2 text-3xl text-ink sm:text-4xl">
          Reserve Your <span className="italic font-normal">Table</span>
        </h2>
        <p className="mt-2 text-sm text-muted">
          Instant online booking for parties up to {MAX_ONLINE_GUESTS} guests. For larger gatherings,
          call{" "}
          <a href={telHref(settings.phone)} className="font-medium text-ink underline">
            {settings.phone}
          </a>
          .
        </p>
      </div>

      <div className="mt-7 space-y-7">
        {/* Guest Details */}
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="res-name" className="label">
              Guest Name *
            </label>
            <input
              id="res-name"
              type="text"
              required
              autoComplete="name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Ananya Rao"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="res-phone" className="label">
              Mobile Number *
            </label>
            <input
              id="res-phone"
              type="tel"
              required
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 00000"
              className="field"
            />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="res-date" className="label">
              Reservation Date *
            </label>
            <input
              id="res-date"
              type="date"
              required
              min={todayIST}
              max={maxDateIST}
              value={reservationDate}
              onChange={(e) => setReservationDate(e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="res-email" className="label">
              Email (Optional)
            </label>
            <input
              id="res-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="guest@example.com"
              className="field"
            />
          </div>
        </div>

        {/* Guest Count Pills */}
        <fieldset>
          <legend className="label">Number of Guests *</legend>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
            {Array.from({ length: MAX_ONLINE_GUESTS }, (_, idx) => idx + 1).map((n) => {
              const selected = guests === n;
              return (
                <button
                  key={n}
                  type="button"
                  onClick={() => setGuests(n)}
                  aria-pressed={selected}
                  className={cn(
                    "flex h-10 items-center justify-center border text-sm font-medium tabular-nums transition-colors",
                    selected
                      ? "border-ink bg-ink text-cream"
                      : "border-line-strong bg-card text-ink hover:border-ink",
                  )}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Seating Zone Selector */}
        <fieldset>
          <legend className="label">Preferred Seating Zone *</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {SEATING_ZONES.map((zone) => {
              const selected = seatingZone === zone;
              return (
                <button
                  key={zone}
                  type="button"
                  onClick={() => handleZoneChange(zone)}
                  aria-pressed={selected}
                  className={cn(
                    "flex flex-col items-start border p-4 text-left transition-colors",
                    selected
                      ? "border-brass bg-brass-tint"
                      : "border-line-strong bg-card hover:border-ink",
                  )}
                >
                  <span className="flex w-full items-center justify-between">
                    <span className="font-serif text-lg font-medium text-ink">{zone}</span>
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        selected ? "bg-brass" : "bg-line-strong",
                      )}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="mt-1 text-xs leading-relaxed text-muted">
                    {SEATING_ZONE_DETAILS[zone].note}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Time Slot Pills */}
        <fieldset className="space-y-4">
          <legend className="label">Time Slot (IST) *</legend>
          {(Object.keys(RESERVATION_SLOTS) as Array<keyof typeof RESERVATION_SLOTS>).map(
            (service) => (
              <div key={service}>
                <p className="mb-2 text-[11px] font-medium text-subtle">{service} Service</p>
                <div className="flex flex-wrap gap-2">
                  {RESERVATION_SLOTS[service].map((slot) => {
                    const selected = timeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        aria-pressed={selected}
                        className={cn(
                          "h-10 border px-3.5 text-xs font-semibold tracking-wide transition-colors",
                          selected
                            ? "border-ink bg-ink text-cream"
                            : "border-line-strong bg-card text-ink hover:border-ink",
                        )}
                      >
                        {formatTime12h(slot)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ),
          )}
        </fieldset>

        {/* Special Requests */}
        <div>
          <label htmlFor="res-notes" className="label">
            Special Requests &amp; Dietary Notes
          </label>
          <textarea
            id="res-notes"
            rows={3}
            maxLength={500}
            value={specialRequests}
            onChange={(e) => setSpecialRequests(e.target.value)}
            placeholder="Birthday or anniversary celebration, Jain preparation, wheelchair access, high chair..."
            className="field"
          />
        </div>

        {error && (
          <div
            className="border border-red-900/30 bg-red-950/[0.04] px-4 py-3 text-xs font-medium text-red-900"
            role="alert"
          >
            {error}
          </div>
        )}

        <button type="submit" disabled={isPending} className="btn btn-primary w-full">
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Confirming Table Request...
            </>
          ) : (
            "Confirm Table Reservation"
          )}
        </button>
      </div>
    </form>
  );
}
