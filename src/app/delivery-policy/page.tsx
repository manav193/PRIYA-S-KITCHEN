import type { Metadata } from "next";
import { getSettings } from "@/lib/data";
import PolicyDocumentShell from "@/components/policies/PolicyDocumentShell";
import { formatTime12h } from "@/lib/storeStatus";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Delivery & Shipping Policy",
  description:
    "Direct Hyderabad delivery radius, distance-based fee slabs, free delivery threshold, and self-takeaway terms for Priya's Kitchen.",
};

export default async function DeliveryPolicyPage() {
  const settings = await getSettings();
  const lunchWindow = `${formatTime12h(settings.lunch_open)} – ${formatTime12h(settings.lunch_close)}`;
  const dinnerWindow = `${formatTime12h(settings.dinner_open)} – ${formatTime12h(settings.dinner_close)}`;

  return (
    <PolicyDocumentShell
      settings={settings}
      eyebrow="Legal & Compliance"
      title={
        <>
          Delivery &amp; <span className="italic font-normal">Shipping Policy</span>
        </>
      }
      intro={`Details on local direct food delivery from ${settings.address}, distance slabs, and self-takeaway pickup.`}
      effectiveDate="December 2026"
      sections={[
        {
          heading: "1. Serviceable Area & Radius",
          paragraphs: [
            `${settings.restaurant_name} delivers freshly prepared food directly across Dilsukhnagar and surrounding Hyderabad neighbourhoods up to ${settings.max_delivery_radius_km} km straight-line distance from our kitchen (${settings.address}).`,
            "Exact delivery eligibility is automatically calculated at checkout from your pinned GPS / map coordinates prior to payment.",
          ],
        },
        {
          heading: "2. Delivery Charges & Free Delivery",
          paragraphs: [
            `Orders with a dish subtotal of ₹${settings.free_delivery_above} or above qualify for FREE direct delivery within our ${settings.max_delivery_radius_km} km radius.`,
            "For orders below the free-delivery threshold, transparent distance-slab charges (₹0–₹60 based on km slab) are shown upfront before Razorpay checkout.",
          ],
        },
        {
          heading: "3. Dispatch Partner & Estimated Time",
          paragraphs: [
            "Once your meal is freshly packed, we dispatch orders via dedicated local delivery partners (including Rapido Parcel riders). Typical preparation and doorstep delivery takes 30 to 50 minutes depending on dish preparation time, distance, and Hyderabad traffic conditions.",
            `Online deliveries operate during our Lunch (${lunchWindow}) and Dinner (${dinnerWindow}) shifts IST, with an automatic cut-off ${settings.order_cutoff_mins} minutes before each shift ends.`,
          ],
        },
        {
          heading: "4. Self-Takeaway Pickup",
          paragraphs: [
            `Customers beyond ${settings.max_delivery_radius_km} km or preferring zero delivery fee may select Self-Takeaway at checkout and collect their freshly packed prepaid order directly from ${settings.address}.`,
          ],
        },
        {
          heading: "5. Unreachable Customer / Wrong Drop Pin",
          paragraphs: [
            `Please double-check your GPS pin, House/Flat number, and 10-digit mobile number before paying. If our rider is unable to reach you by phone at the pinned doorstep for over 15 minutes, the order may be returned to our kitchen at ${settings.address} without refund eligibility for perishable food.`,
          ],
        },
      ]}
    />
  );
}
