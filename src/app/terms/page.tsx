import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import PolicyDocumentShell from "@/components/policies/PolicyDocumentShell";
import { formatTime12h } from "@/lib/storeStatus";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and conditions governing dine-in reservations, direct takeaway, and online delivery orders at Priya's Kitchen.",
};

export default async function TermsPage() {
  const settings = await getSettings();
  const lunchWindow = `${formatTime12h(settings.lunch_open)} – ${formatTime12h(settings.lunch_close)}`;
  const dinnerWindow = `${formatTime12h(settings.dinner_open)} – ${formatTime12h(settings.dinner_close)}`;

  return (
    <PolicyDocumentShell
      settings={settings}
      eyebrow="Legal & Compliance"
      title={
        <>
          Terms &amp; <span className="italic font-normal">Conditions</span>
        </>
      }
      intro={`Please read these Terms & Conditions carefully before placing an online order or table reservation with ${settings.restaurant_name}.`}
      effectiveDate="December 2026"
      sections={[
        {
          heading: "1. Merchant Identity & Scope",
          paragraphs: [
            `This website is operated by ${settings.restaurant_name} (${settings.tagline}), located at ${settings.address}. By accessing our menu, reserving a table, or placing a prepaid order, you agree to these Terms & Conditions.`,
          ],
        },
        {
          heading: "2. Menu Availability, Pricing & Taxes",
          paragraphs: [
            `All prices listed are in Indian Rupees (INR) and are exclusive of ${settings.gst_percent}% GST (${(settings.gst_percent / 2).toFixed(1)}% CGST + ${(settings.gst_percent / 2).toFixed(1)}% SGST) and applicable hygienic packaging charges (₹${settings.packaging_fee}).`,
            "Authoritative pricing, portion sizes (Single, Full, Family), promotional discounts, and stock availability are validated server-side at checkout.",
          ],
        },
        {
          heading: "3. Strictly Prepaid Online Orders",
          paragraphs: [
            "To ensure freshly cooked batches and zero food wastage, all direct online delivery and self-takeaway orders are 100% prepaid via Razorpay (UPI, Cards, and Netbanking). Cash on Delivery (COD) is not offered for online orders.",
          ],
        },
        {
          heading: "4. Store Hours & Order Cut-Off",
          paragraphs: [
            `Online orders are accepted in IST (Asia/Kolkata) during our Lunch shift (${lunchWindow}) and Dinner shift (${dinnerWindow}), closing ${settings.order_cutoff_mins} minutes prior to the end of each shift or whenever the kitchen temporarily pauses online queues due to peak capacity.`,
          ],
        },
        {
          heading: "5. Customer Responsibilities & Governing Law",
          paragraphs: [
            `Customers must provide an accurate 10-digit mobile number, House/Flat number, and drop location pin within ${settings.max_delivery_radius_km} km of ${settings.address}. Any disputes are subject to the exclusive jurisdiction of courts in Hyderabad, Telangana.`,
          ],
        },
      ]}
    />
  );
}
