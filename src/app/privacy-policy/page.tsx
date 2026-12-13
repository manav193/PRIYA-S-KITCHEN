import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import PolicyDocumentShell from "@/components/policies/PolicyDocumentShell";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Priya's Kitchen collects, processes, and safeguards customer order, reservation, and payment information.",
};

export default async function PrivacyPolicyPage() {
  const settings = await getSettings();

  return (
    <PolicyDocumentShell
      settings={settings}
      eyebrow="Legal & Compliance"
      title={
        <>
          Privacy <span className="italic font-normal">Policy</span>
        </>
      }
      intro={`This Privacy Policy describes how ${settings.restaurant_name} collects, uses, and protects your personal information when you dine with us or order online.`}
      effectiveDate="December 2026"
      sections={[
        {
          heading: "1. Information We Collect",
          paragraphs: [
            `When you place a direct order, reserve a table, or submit a review with ${settings.restaurant_name} (${settings.address}), we collect only the details strictly required to fulfil your hospitality request.`,
          ],
          bullets: [
            "Contact Details: Full name, 10-digit mobile number, and optional email address for reservations or receipts.",
            "Delivery Coordinates & Address: House/flat/floor number, nearby landmark, street address, and map coordinates (latitude/longitude) solely to dispatch orders accurately.",
            "Order & Billing Records: Selected dishes, custom kitchen notes, itemized totals, and GST invoice breakdown.",
          ],
        },
        {
          heading: "2. Payment Security & Razorpay",
          paragraphs: [
            "All online orders are processed strictly via Razorpay on PCI-DSS compliant checkout flows (UPI, Credit/Debit Cards, and Netbanking). We never store card numbers, CVV codes, UPI PINs, or netbanking passwords on our servers.",
            "We retain only your Razorpay order and payment reference IDs to reconcile orders, issue refunds where applicable, and handle customer support.",
          ],
        },
        {
          heading: "3. How We Use Your Information",
          paragraphs: [
            "Your data is used exclusively to prepare your food, coordinate dispatch partners (such as Rapido Parcel riders), confirm table reservations, and communicate live order status or support updates.",
            "We do not sell, rent, or trade customer contact lists or order histories to third-party advertisers.",
          ],
        },
        {
          heading: "4. Cookies, Local Storage & Tracking Security",
          paragraphs: [
            "Essential browser storage is used only to remember items in your active food bag and promo selections. Order tracking lookups return only non-sensitive status and itemized order summaries for your specific PK order number.",
          ],
        },
        {
          heading: "5. Data Retention & Contact",
          paragraphs: [
            `Order and tax invoices are retained in compliance with Indian GST and food safety regulations. For privacy questions, data correction, or deletion requests, please contact us at ${settings.email} or call ${settings.phone}.`,
          ],
        },
      ]}
    />
  );
}
