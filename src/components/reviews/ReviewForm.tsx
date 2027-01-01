"use client";

import { useState, useTransition } from "react";
import { ArrowUpRight, Check, Loader2, Star } from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import { readDemoStore, writeDemoStore } from "@/lib/demoStore";
import { mockReviews } from "@/lib/mockData";
import { cn } from "@/lib/format";
import { safeRandomUUID } from "@/lib/uuid";
import { submitReviewAction } from "@/app/reviews/actions";

const RATING_CAPTIONS: Record<number, string> = {
  1: "1 / 5 — Fell short of expectations",
  2: "2 / 5 — Room for improvement",
  3: "3 / 5 — A pleasant meal",
  4: "4 / 5 — Memorable food & hospitality",
  5: "5 / 5 — Exceptional in every detail",
};

export default function ReviewForm() {
  const settings = useSettings();
  const [isPending, startTransition] = useTransition();

  const [customerName, setCustomerName] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [submitted, setSubmitted] = useState<{
    rating: number;
    customerName: string;
  } | null>(null);

  const displayRating = hoverRating ?? rating;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await submitReviewAction({
        customer_name: customerName,
        rating,
        comment,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (!result.persistedToSupabase) {
        const current = readDemoStore().reviews ?? mockReviews;
        writeDemoStore({
          reviews: [
            {
              id: safeRandomUUID(),
              customer_name: result.customerName,
              rating: result.submittedRating,
              comment: comment.trim(),
              is_approved: false,
              created_at: new Date().toISOString(),
            },
            ...current,
          ],
        });
      }

      setSubmitted({
        rating: result.submittedRating,
        customerName: result.customerName,
      });
    });
  };

  const resetForm = () => {
    setSubmitted(null);
    setCustomerName("");
    setComment("");
    setRating(5);
    setError(null);
  };

  /* ------------------------------------------------------------------ */
  /* Post-submission Thank-You Panel                                    */
  /* ------------------------------------------------------------------ */
  if (submitted) {
    const isHighRating = submitted.rating >= 4;

    return (
      <div className="animate-rise-in border border-line bg-card p-7 sm:p-10">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-6 w-6 items-center justify-center bg-brass text-white">
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brass">
            {isHighRating ? "With Our Gratitude" : "Thank You For Writing To Us"}
          </p>
        </div>

        <h3 className="display mt-4 text-3xl text-ink sm:text-4xl">
          {isHighRating ? (
            <>
              Thank you, {submitted.customerName} — your kind words{" "}
              <span className="italic font-normal">mean the world</span> to our kitchen.
            </>
          ) : (
            <>Thank you for your candid feedback, {submitted.customerName}.</>
          )}
        </h3>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
          {isHighRating
            ? "Your note has been received and will appear in our guestbook following moderation. Independent reviews help fellow diners discover regional Indian kitchens — if you have thirty seconds to spare, we would be honoured if you shared your experience on Google Maps."
            : "Your review has been shared directly with our Managing Partner and Head Chef for review prior to moderation. Every note helps us hold our kitchen and dining room to the standard our guests deserve."}
        </p>

        {isHighRating && settings.google_review_url && (
          <div className="mt-7 border border-brass/30 bg-brass-tint p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                  Share on Google Maps
                </p>
                <p className="mt-1 font-serif text-xl font-medium text-ink">
                  Help neighbours discover {settings.restaurant_name}
                </p>
              </div>
              <a
                href={settings.google_review_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-brass shrink-0"
              >
                Review on Google Maps
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={resetForm}
            className="text-xs font-semibold uppercase tracking-[0.16em] text-muted underline hover:text-ink"
          >
            Submit another review
          </button>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------ */
  /* Write a Review Form                                                */
  /* ------------------------------------------------------------------ */
  return (
    <form
      onSubmit={handleSubmit}
      className="border border-line bg-card p-7 sm:p-10"
      noValidate
    >
      <p className="eyebrow">Guestbook Entry</p>
      <h2 className="display mt-2 text-3xl text-ink sm:text-4xl">
        Write a <span className="italic font-normal">Review</span>
      </h2>
      <p className="mt-2 text-sm text-muted">
        Dined with us in Dilsukhnagar or ordered home delivery? Share an honest note with our team.
      </p>

      <div className="mt-7 space-y-6">
        {/* Star Rating Selector */}
        <fieldset>
          <legend className="label">Your Rating *</legend>
          <div className="flex flex-wrap items-center gap-4">
            <div
              className="inline-flex items-center gap-1.5"
              onMouseLeave={() => setHoverRating(null)}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= displayRating;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    aria-pressed={rating === star}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="p-1 transition-transform hover:scale-105 focus:outline-none focus-visible:outline-2 focus-visible:outline-brass"
                  >
                    <Star
                      className={cn(
                        "h-7 w-7 transition-colors",
                        filled ? "text-brass" : "text-line-strong",
                      )}
                      fill={filled ? "currentColor" : "none"}
                      strokeWidth={1.5}
                    />
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-medium text-muted">
              {RATING_CAPTIONS[displayRating]}
            </span>
          </div>
        </fieldset>

        {/* Guest Name */}
        <div>
          <label htmlFor="rev-name" className="label">
            Your Name *
          </label>
          <input
            id="rev-name"
            type="text"
            required
            maxLength={60}
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. Rohan Mehta"
            className="field"
          />
        </div>

        {/* Review Comment */}
        <div>
          <div className="flex items-baseline justify-between">
            <label htmlFor="rev-comment" className="label">
              Your Experience *
            </label>
            <span className="text-[11px] tabular-nums text-subtle">
              {comment.trim().length} / 1000
            </span>
          </div>
          <textarea
            id="rev-comment"
            rows={4}
            required
            minLength={10}
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell us about the dishes you tried, the service or how your delivery arrived..."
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

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-subtle">
            Reviews appear publicly once verified by our hospitality desk.
          </p>
          <button type="submit" disabled={isPending} className="btn btn-primary shrink-0">
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Submitting...
              </>
            ) : (
              "Submit Review"
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
