import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import PolicyDocumentShell from "@/components/policies/PolicyDocumentShell";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "Cancellation windows, missing-item resolutions, and Razorpay prepaid refund timelines for Priya's Kitchen.",
};

export default async function RefundPolicyPage() {
  const settings = await getSettings();

  return (
    <PolicyDocumentShell
      settings={settings}
      eyebrow="Legal & Compliance"
      title={
        <>
          Refund &amp; <span className="italic font-normal">Cancellation Policy</span>
        </>
      }
      intro="Clear, fair guidelines on order cancellations, kitchen unavailability, and prepaid Razorpay refund timelines."
      effectiveDate="December 2026"
      sections={[
        {
          heading: "1. Order Cancellation Policy",
          paragraphs: [
            "Because every biryani, pulao, starter, and curry is freshly prepared or packed to order immediately upon payment confirmation, orders cannot be cancelled by the customer once kitchen preparation has begun.",
            `If you placed an order by mistake and call our kitchen desk immediately at ${settings.phone} within 2 minutes of payment, we will cancel the order and initiate a full refund if cooking has not yet started.`,
          ],
        },
        {
          heading: "2. Kitchen-Initiated Cancellations",
          paragraphs: [
            "In rare circumstances where a dish runs out of stock or delivery riders are unavailable due to severe weather, our team will contact you promptly to offer an equivalent substitution or a 100% refund.",
          ],
        },
        {
          heading: "3. Missing, Damaged, or Incorrect Items",
          paragraphs: [
            `If an item is missing, spilled, or incorrect upon delivery, please share your Order Number and a clear photograph via WhatsApp or call ${settings.phone} (or email ${settings.email}) within 2 hours of delivery. Verified claims receive an instant item replacement or proportionate refund.`,
          ],
        },
        {
          heading: "4. Refund Processing Timeline",
          paragraphs: [
            "Approved refunds are issued back to your original payment method (UPI, Debit/Credit Card, or Netbanking) through Razorpay.",
            "Refunds typically reflect in your bank account or UPI app within 5 to 7 business days depending on your issuing bank's settlement cycle.",
          ],
        },
      ]}
    />
  );
}
