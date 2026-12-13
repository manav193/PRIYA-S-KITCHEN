import type { Metadata } from "next";
import PageHeader from "@/components/ui/PageHeader";
import CheckoutFlow from "@/components/checkout/CheckoutFlow";

export const metadata: Metadata = {
  title: "Prepaid Checkout",
  description:
    "Complete your prepaid online delivery or self-takeaway order from Priya's Kitchen, Dilsukhnagar, Hyderabad.",
};

export default function CheckoutPage() {
  return (
    <>
      <PageHeader
        eyebrow="Direct Kitchen Checkout • Prepaid Only"
        title={
          <>
            Complete Your <span className="italic font-normal">Order</span>
          </>
        }
        intro="Choose doorstep delivery via Rapido or complimentary counter pickup from Dilsukhnagar. All online orders are 100% prepaid via UPI, cards or netbanking."
      />
      <section className="py-12 sm:py-16">
        <div className="container-page">
          <CheckoutFlow />
        </div>
      </section>
    </>
  );
}
