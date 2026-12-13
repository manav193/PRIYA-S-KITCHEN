import type { Metadata } from "next";
import Image from "next/image";
import { ArrowUpRight, Phone } from "lucide-react";
import { getSettings } from "@/lib/data";
import { brandImages } from "@/lib/mockData";
import { CATERING_BANNER_TEXT, RESERVATION_WINDOW_DAYS } from "@/lib/constants";
import { formatTime12h, getISTDateString } from "@/lib/storeStatus";
import { telHref, whatsappHref } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import ReservationForm from "@/components/reservations/ReservationForm";

export const metadata: Metadata = {
  title: "Book a Table & Catering Enquiries",
  description:
    "Reserve a table for Lunch or Dinner at Priya's Kitchen in Dilsukhnagar, Hyderabad, or enquire for party, function, office and bulk catering.",
};

export default async function BookTablePage() {
  const settings = await getSettings();
  const todayIST = getISTDateString();
  const defaultDateIST = getISTDateString(new Date(), 1);
  const maxDateIST = getISTDateString(new Date(), RESERVATION_WINDOW_DAYS);

  return (
    <>
      <PageHeader
        eyebrow="Dine-In & Bulk Catering • Dilsukhnagar"
        title={
          <>
            Reserve a <span className="italic font-normal">Table</span>
          </>
        }
        intro="Join us for Lunch or Dinner in Dilsukhnagar, or coordinate party, office and function catering directly with our kitchen team."
      />

      <section className="py-14 sm:py-20">
        <div className="container-page">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Split-Shift Hours, House Notes & Catering */}
            <div className="space-y-8 lg:col-span-5">
              <div className="relative aspect-[16/11] w-full overflow-hidden border border-line bg-sand">
                <Image
                  src={brandImages.privateDining}
                  alt="Family and group dining table at Priya's Kitchen, Dilsukhnagar"
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
              </div>

              {/* Split-Shift Dining Hours */}
              <div className="border border-line bg-card p-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                  Split-Shift Timings (IST)
                </p>
                <h2 className="mt-2 font-serif text-2xl font-medium text-ink">
                  Daily Service Schedule
                </h2>
                <dl className="mt-5 divide-y divide-line text-sm">
                  <div className="flex justify-between py-3">
                    <dt className="text-muted">Lunch Shift</dt>
                    <dd className="font-medium text-ink">
                      {formatTime12h(settings.lunch_open)} &ndash;{" "}
                      {formatTime12h(settings.lunch_close)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-3">
                    <dt className="text-muted">Afternoon Prep Break</dt>
                    <dd className="text-subtle">
                      {formatTime12h(settings.lunch_close)} &ndash;{" "}
                      {formatTime12h(settings.dinner_open)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-3">
                    <dt className="text-muted">Dinner Shift</dt>
                    <dd className="font-medium text-ink">
                      {formatTime12h(settings.dinner_open)} &ndash;{" "}
                      {formatTime12h(settings.dinner_close)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Catering Highlight Card */}
              <div className="border border-brass/35 bg-brass-tint p-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                  By SBT &ndash; Sri Balaji Tiffins 1989
                </p>
                <h2 className="mt-2 font-serif text-2xl font-medium text-ink">
                  {CATERING_BANNER_TEXT}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Planning a family celebration, housewarming, corporate lunch box order or festival
                  gathering across Hyderabad? We prepare sealed bulk handis of Dum Biryani, Pulaos,
                  Starters and Curries to your exact guest count and spice preference.
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <a
                    href={whatsappHref(
                      settings.phone,
                      "Hello Priya's Kitchen, I would like a catering / bulk order quote.",
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-brass h-10 px-4 text-[11px]"
                  >
                    WhatsApp Catering Desk
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href={telHref(settings.phone)}
                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-ink"
                  >
                    <Phone className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
                    <span className="link-underline">{settings.phone}</span>
                  </a>
                </div>
              </div>

              {/* House Notes */}
              <div className="border border-line bg-card p-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
                  House Notes
                </p>
                <h2 className="mt-2 font-serif text-2xl font-medium text-ink">
                  Dining &amp; Group Seating
                </h2>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
                  <li>
                    <span className="font-medium text-ink">Fresh To Order:</span> Good food takes
                    time — pre-mentioning Family Pack Biryanis or Pulaos in Special Requests lets our
                    kitchen time your handi right as you arrive.
                  </li>
                  <li>
                    <span className="font-medium text-ink">Holding Policy:</span> Reserved tables
                    are held for 15 minutes during peak dinner hours in Dilsukhnagar.
                  </li>
                </ul>
              </div>
            </div>

            {/* Right Column: Structured Reservation Form */}
            <div className="lg:col-span-7">
              <ReservationForm
                todayIST={todayIST}
                defaultDateIST={defaultDateIST}
                maxDateIST={maxDateIST}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
