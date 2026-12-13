import { Suspense } from "react";
import type { Metadata } from "next";
import PageHeader from "@/components/ui/PageHeader";
import OrderTracker from "@/components/orders/OrderTracker";

export const metadata: Metadata = {
  title: "Track Order",
  description:
    "Track your Priya's Kitchen online delivery or takeaway order live from our Dilsukhnagar kitchen to your doorstep.",
};

export default function TrackOrderPage() {
  return (
    <>
      <PageHeader
        eyebrow="Live Kitchen & Rapido Dispatch"
        title={
          <>
            Track Your <span className="italic font-normal">Order</span>
          </>
        }
        intro="Enter your PK order number or 10-digit mobile number to view live kitchen preparation, rider dispatch and your itemized GST receipt."
      />

      <section className="py-12 sm:py-16">
        <div className="container-page">
          <Suspense
            fallback={
              <div className="mx-auto max-w-3xl border border-line bg-card p-10 text-center text-sm text-muted">
                Loading order tracker...
              </div>
            }
          >
            <OrderTracker />
          </Suspense>
        </div>
      </section>
    </>
  );
}
