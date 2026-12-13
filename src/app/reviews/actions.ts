"use server";

import { createPublicClient } from "@/lib/supabase/server";

export interface SubmitReviewInput {
  customer_name: string;
  rating: number;
  comment: string;
}

export type SubmitReviewResult =
  | {
      ok: true;
      submittedRating: number;
      customerName: string;
      persistedToSupabase: boolean;
    }
  | {
      ok: false;
      error: string;
    };

export async function submitReviewAction(
  input: SubmitReviewInput,
): Promise<SubmitReviewResult> {
  const name = input.customer_name.trim();
  if (name.length < 2 || name.length > 60) {
    return { ok: false, error: "Please enter your name (2–60 characters)." };
  }

  const rating = Math.round(Number(input.rating));
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    return { ok: false, error: "Please select a star rating between 1 and 5." };
  }

  const comment = input.comment.trim();
  if (comment.length < 10 || comment.length > 1000) {
    return {
      ok: false,
      error: "Please share at least 10 characters about your dining or delivery experience.",
    };
  }

  const supabase = createPublicClient();
  if (!supabase) {
    return {
      ok: true,
      submittedRating: rating,
      customerName: name,
      persistedToSupabase: false,
    };
  }

  // Insert with `is_approved: false` and without `.select()` so anonymous
  // submission passes RLS cleanly while unapproved reviews remain hidden.
  const { error } = await supabase.from("reviews").insert({
    id: crypto.randomUUID(),
    customer_name: name,
    rating,
    comment,
    is_approved: false,
  });

  if (error) {
    return {
      ok: false,
      error: "We could not record your review at the moment. Please try again shortly.",
    };
  }

  return {
    ok: true,
    submittedRating: rating,
    customerName: name,
    persistedToSupabase: true,
  };
}
