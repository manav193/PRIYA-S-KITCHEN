"use client";

import { useEffect, useState } from "react";
import type { Review } from "@/types/database";
import { readDemoStore, subscribeDemoStore } from "@/lib/demoStore";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatDate } from "@/lib/format";
import StarRating from "@/components/ui/StarRating";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function ReviewsDisplay({ initialReviews }: { initialReviews: Review[] }) {
  const [demoApproved, setDemoApproved] = useState<Review[] | null>(null);

  useEffect(() => {
    if (isSupabaseConfigured) return;
    const sync = () => {
      const stored = readDemoStore().reviews;
      setDemoApproved(stored ? stored.filter((r) => r.is_approved) : null);
    };
    sync();
    return subscribeDemoStore(sync);
  }, []);

  const reviews = demoApproved ?? initialReviews;
  const total = reviews.length;
  const average = total > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : 5.0;

  const distribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = reviews.filter((r) => r.rating === stars).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return { stars, count, pct };
  });

  return (
    <>
      {/* Rating Overview Summary */}
      <section className="border-b border-line py-12 sm:py-16">
        <div className="container-page">
          <div className="grid gap-10 border border-line bg-card p-7 sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="flex flex-col items-start border-b border-line pb-8 lg:col-span-4 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-10">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                Verified Guest Rating
              </p>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="font-serif text-6xl font-medium tabular-nums text-ink">
                  {average.toFixed(1)}
                </span>
                <span className="text-sm text-subtle">out of 5.0</span>
              </div>
              <StarRating rating={average} size={17} className="mt-3" />
              <p className="mt-2 text-xs text-muted">
                Based on {total} approved {total === 1 ? "entry" : "entries"} in our guestbook
              </p>
            </div>

            <div className="space-y-2.5 lg:col-span-5 lg:px-4">
              {distribution.map(({ stars, count, pct }) => (
                <div key={stars} className="flex items-center gap-3 text-xs">
                  <span className="w-12 shrink-0 font-medium tabular-nums text-ink">
                    {stars} {stars === 1 ? "star" : "stars"}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden bg-sand">
                    <div
                      className="h-full bg-brass transition-all duration-500"
                      style={{ width: `${pct}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right tabular-nums text-muted">{count}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col items-start justify-between gap-4 border-t border-line pt-6 lg:col-span-3 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <p className="text-sm leading-relaxed text-muted">
                Visited us in Dilsukhnagar or ordered home delivery? We read every single note.
              </p>
              <a href="#write-review" className="btn btn-outline w-full">
                Write a Review
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Approved Guest Reviews Grid */}
      <section className="border-b border-line py-14 sm:py-20">
        <div className="container-page">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between border border-line bg-card p-7"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <StarRating rating={review.rating} size={14} />
                    <time
                      dateTime={review.created_at}
                      className="text-[11px] uppercase tracking-[0.14em] text-subtle"
                    >
                      {formatDate(review.created_at)}
                    </time>
                  </div>
                  <blockquote className="mt-5 text-[15px] leading-relaxed text-ink">
                    &ldquo;{review.comment}&rdquo;
                  </blockquote>
                </div>

                <div className="mt-6 flex items-center gap-3 border-t border-line pt-4">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center border border-line bg-sand font-serif text-sm font-semibold text-brass"
                    aria-hidden="true"
                  >
                    {initials(review.customer_name)}
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                      {review.customer_name}
                    </p>
                    <p className="text-[11px] text-subtle">Verified Guest</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
