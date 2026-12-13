import type { Metadata } from "next";
import { getApprovedReviews } from "@/lib/data";
import PageHeader from "@/components/ui/PageHeader";
import ReviewsDisplay from "@/components/reviews/ReviewsDisplay";
import ReviewForm from "@/components/reviews/ReviewForm";

export const metadata: Metadata = {
  title: "Guest Reviews",
  description:
    "Read verified dining, takeaway, delivery and catering reviews from guests of Priya's Kitchen in Dilsukhnagar, Hyderabad.",
};

export default async function ReviewsPage() {
  const reviews = await getApprovedReviews();

  return (
    <>
      <PageHeader
        eyebrow="The Guestbook • Dilsukhnagar"
        title={
          <>
            Words From Our <span className="italic font-normal">Guests</span>
          </>
        }
        intro="Notes from Dilsukhnagar regulars, Sunday Family Pack tables and function catering hosts across Hyderabad."
      />

      <ReviewsDisplay initialReviews={reviews} />

      <section id="write-review" className="scroll-mt-28 bg-sand/40 py-16 sm:py-20">
        <div className="container-page">
          <div className="mx-auto max-w-3xl">
            <ReviewForm />
          </div>
        </div>
      </section>
    </>
  );
}
