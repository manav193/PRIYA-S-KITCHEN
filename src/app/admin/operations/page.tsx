"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Check,
  EyeOff,
  Phone,
  Plus,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAdmin } from "@/context/AdminContext";
import type { GalleryCategory, ReservationStatus } from "@/types/database";
import { cn, formatDate, telHref, whatsappHref } from "@/lib/format";
import { formatTime12h } from "@/lib/storeStatus";
import StarRating from "@/components/ui/StarRating";

type OpsTab = "reservations" | "gallery" | "reviews";

const GALLERY_LABELS: Record<GalleryCategory, string> = {
  ambiance: "Ambiance",
  food: "Culinary",
  events: "Celebrations",
};

export default function AdminOperationsPage() {
  const {
    settings,
    reservations,
    gallery,
    reviews,
    setReservationStatus,
    addGalleryPhoto,
    removeGalleryPhoto,
    setReviewApproval,
    removeReview,
    isBusy,
  } = useAdmin();

  const [tab, setTab] = useState<OpsTab>("reservations");
  const [resFilter, setResFilter] = useState<"all" | ReservationStatus>("all");
  const [revFilter, setRevFilter] = useState<"all" | "pending" | "approved">("all");

  // New Gallery Photo form state
  const [photoUrl, setPhotoUrl] = useState("");
  const [photoCategory, setPhotoCategory] = useState<GalleryCategory>("food");
  const [photoCaption, setPhotoCaption] = useState("");

  const pendingBookingsCount = reservations.filter((r) => r.status === "pending").length;
  const pendingReviewsCount = reviews.filter((r) => !r.is_approved).length;

  const visibleReservations = reservations.filter((r) =>
    resFilter === "all" ? true : r.status === resFilter,
  );

  const visibleReviews = reviews.filter((r) => {
    if (revFilter === "pending") return !r.is_approved;
    if (revFilter === "approved") return r.is_approved;
    return true;
  });

  const handleAddPhoto = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!photoUrl.trim() || !photoCaption.trim()) return;
    const ok = await addGalleryPhoto({
      image_url: photoUrl,
      category: photoCategory,
      caption: photoCaption,
    });
    if (ok) {
      setPhotoUrl("");
      setPhotoCaption("");
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="eyebrow eyebrow-rule">Front-of-House &amp; Reputation</p>
        <h1 className="display mt-3 text-4xl text-ink sm:text-5xl">
          Bookings, Gallery &amp; <span className="italic font-normal">Reviews</span>
        </h1>
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-4">
        <button
          type="button"
          onClick={() => setTab("reservations")}
          className={cn(
            "inline-flex h-10 items-center gap-2 border px-4 text-xs font-semibold uppercase tracking-[0.15em]",
            tab === "reservations"
              ? "border-ink bg-ink text-cream"
              : "border-line bg-card text-muted hover:text-ink",
          )}
        >
          <span>Table Reservations</span>
          <span
            className={cn(
              "px-1.5 py-0.5 text-[10px]",
              pendingBookingsCount > 0 ? "bg-brass text-white" : "bg-cream text-muted",
            )}
          >
            {pendingBookingsCount} pending
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab("gallery")}
          className={cn(
            "inline-flex h-10 items-center gap-2 border px-4 text-xs font-semibold uppercase tracking-[0.15em]",
            tab === "gallery"
              ? "border-ink bg-ink text-cream"
              : "border-line bg-card text-muted hover:text-ink",
          )}
        >
          <span>Photo Gallery ({gallery.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab("reviews")}
          className={cn(
            "inline-flex h-10 items-center gap-2 border px-4 text-xs font-semibold uppercase tracking-[0.15em]",
            tab === "reviews"
              ? "border-ink bg-ink text-cream"
              : "border-line bg-card text-muted hover:text-ink",
          )}
        >
          <span>Guest Reviews</span>
          <span
            className={cn(
              "px-1.5 py-0.5 text-[10px]",
              pendingReviewsCount > 0 ? "bg-brass text-white" : "bg-cream text-muted",
            )}
          >
            {pendingReviewsCount} to review
          </span>
        </button>
      </div>

      {/* ================================================================ */}
      {/* TAB 1: TABLE RESERVATIONS                                        */}
      {/* ================================================================ */}
      {tab === "reservations" && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["all", "pending", "confirmed", "cancelled"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setResFilter(st)}
                className={cn(
                  "h-8 border px-3 text-[11px] font-semibold uppercase tracking-[0.14em]",
                  resFilter === st
                    ? "border-brass bg-brass-tint text-ink"
                    : "border-line bg-card text-muted hover:text-ink",
                )}
              >
                {st}
              </button>
            ))}
          </div>

          {visibleReservations.length === 0 ? (
            <div className="border border-line bg-card p-10 text-center text-sm text-muted">
              No reservations in this view.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleReservations.map((res) => (
                <article
                  key={res.id}
                  className="flex flex-col justify-between gap-4 border border-line bg-card p-5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-serif text-2xl font-medium text-ink">
                        {res.customer_name}
                      </h3>
                      <span
                        className={cn(
                          "px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]",
                          res.status === "confirmed"
                            ? "bg-emerald-950/[0.08] text-emerald-900"
                            : res.status === "cancelled"
                              ? "bg-red-950/[0.08] text-red-900"
                              : "bg-amber-500/15 text-amber-900",
                        )}
                      >
                        {res.status}
                      </span>
                    </div>

                    <p className="text-sm text-ink">
                      <strong>
                        {formatDate(`${res.reservation_date}T12:00:00+05:30`, {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </strong>{" "}
                      at <strong>{formatTime12h(res.time_slot)}</strong> &middot;{" "}
                      <strong>{res.guests} guests</strong> &middot; {res.seating_zone}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                      <a
                        href={telHref(res.phone)}
                        className="inline-flex items-center gap-1 font-medium text-ink underline"
                      >
                        <Phone className="h-3 w-3 text-brass" />
                        {res.phone}
                      </a>
                      <a
                        href={whatsappHref(
                          res.phone,
                          `Hello ${res.customer_name}, your table for ${res.guests} guests on ${res.reservation_date} at ${formatTime12h(res.time_slot)} at ${settings.restaurant_name} (${settings.address}) is CONFIRMED.`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-brass underline"
                      >
                        WhatsApp Guest
                        <ArrowUpRight className="h-3 w-3" />
                      </a>
                      {res.email && <span>&middot; {res.email}</span>}
                    </div>

                    {res.special_requests && (
                      <p className="mt-2 border-l-2 border-brass/50 pl-2.5 text-xs italic text-muted">
                        &ldquo;{res.special_requests}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    {res.status !== "confirmed" && (
                      <button
                        type="button"
                        onClick={() => setReservationStatus(res.id, "confirmed")}
                        className="inline-flex h-9 items-center gap-1.5 border border-emerald-700/40 bg-emerald-950/[0.06] px-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-900 hover:bg-emerald-700 hover:text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirm
                      </button>
                    )}
                    {res.status !== "cancelled" && (
                      <button
                        type="button"
                        onClick={() => setReservationStatus(res.id, "cancelled")}
                        className="inline-flex h-9 items-center gap-1.5 border border-red-900/30 bg-card px-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-red-900 hover:bg-red-900 hover:text-white"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 2: GALLERY MANAGER                                           */}
      {/* ================================================================ */}
      {tab === "gallery" && (
        <section className="space-y-6">
          <form onSubmit={handleAddPhoto} className="border border-line bg-card p-6">
            <h2 className="font-serif text-2xl font-medium text-ink">Add Photograph</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-12 sm:items-end">
              <div className="sm:col-span-5">
                <label htmlFor="g-url" className="label">
                  Image URL (Unsplash / Supabase Storage) *
                </label>
                <input
                  id="g-url"
                  type="url"
                  required
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/photo-..."
                  className="field h-10 text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="g-cat" className="label">
                  Category *
                </label>
                <select
                  id="g-cat"
                  value={photoCategory}
                  onChange={(e) => setPhotoCategory(e.target.value as GalleryCategory)}
                  className="field h-10 text-sm"
                >
                  <option value="food">Culinary</option>
                  <option value="ambiance">Ambiance</option>
                  <option value="events">Celebrations</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="g-cap" className="label">
                  Caption *
                </label>
                <input
                  id="g-cap"
                  type="text"
                  required
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Mutton Ghee Roast Pulao off the pass"
                  className="field h-10 text-sm"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button type="submit" disabled={isBusy} className="btn btn-primary h-10">
                <Plus className="h-4 w-4" />
                Add to Gallery
              </button>
            </div>
          </form>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((img) => (
              <article key={img.id} className="border border-line bg-card">
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-line bg-sand">
                  <Image
                    src={img.image_url}
                    alt={img.caption}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover"
                  />
                  <span className="absolute left-3 top-3 border border-line bg-cream/95 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-brass">
                    {GALLERY_LABELS[img.category]}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 p-4">
                  <p className="truncate text-sm text-ink">{img.caption}</p>
                  <button
                    type="button"
                    onClick={() => removeGalleryPhoto(img.id)}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-line text-muted hover:border-red-800 hover:text-red-800"
                    aria-label={`Delete ${img.caption}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ================================================================ */}
      {/* TAB 3: GUEST REVIEWS MODERATION                                  */}
      {/* ================================================================ */}
      {tab === "reviews" && (
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "all", label: `All (${reviews.length})` },
                { key: "pending", label: `Pending Moderation (${pendingReviewsCount})` },
                {
                  key: "approved",
                  label: `Published (${reviews.length - pendingReviewsCount})`,
                },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setRevFilter(f.key)}
                className={cn(
                  "h-8 border px-3 text-[11px] font-semibold uppercase tracking-[0.14em]",
                  revFilter === f.key
                    ? "border-brass bg-brass-tint text-ink"
                    : "border-line bg-card text-muted hover:text-ink",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visibleReviews.length === 0 ? (
            <div className="border border-line bg-card p-10 text-center text-sm text-muted">
              No reviews in this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="flex flex-col justify-between gap-4 border border-line bg-card p-5 sm:flex-row sm:items-center"
                >
                  <div className="max-w-2xl space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-semibold text-ink">{rev.customer_name}</span>
                      <StarRating rating={rev.rating} size={13} />
                      <span
                        className={cn(
                          "px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]",
                          rev.is_approved
                            ? "bg-emerald-950/[0.08] text-emerald-900"
                            : "bg-amber-500/15 text-amber-900",
                        )}
                      >
                        {rev.is_approved ? "Published" : "Pending Moderation"}
                      </span>
                      <span className="text-xs text-subtle">{formatDate(rev.created_at)}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center gap-2 sm:shrink-0">
                    {rev.is_approved ? (
                      <button
                        type="button"
                        onClick={() => setReviewApproval(rev.id, false)}
                        className="inline-flex h-9 items-center gap-1.5 border border-line px-3 text-xs font-semibold uppercase tracking-[0.12em] text-muted hover:border-ink hover:text-ink"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        Hide
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReviewApproval(rev.id, true)}
                        className="inline-flex h-9 items-center gap-1.5 border border-ink bg-ink px-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-cream hover:bg-brass hover:border-brass"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve &amp; Publish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeReview(rev.id)}
                      className="inline-flex h-9 w-9 items-center justify-center border border-line text-muted hover:border-red-800 hover:text-red-800"
                      aria-label={`Delete review by ${rev.customer_name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
