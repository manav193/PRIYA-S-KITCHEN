"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useSettings } from "@/context/SettingsContext";
import { CATERING_BANNER_TEXT, NAV_LINKS } from "@/lib/constants";
import { formatMinutes12h, formatTime12h, parseTimeToMinutes } from "@/lib/storeStatus";
import { formatINR, telHref, whatsappHref } from "@/lib/format";

/**
 * Public 4-column hospitality footer.
 * Strictly contains NO links to `/admin` or `/login`.
 */
export default function Footer() {
  const s = useSettings();
  const lunchCutoff = formatMinutes12h(
    Math.max(
      parseTimeToMinutes(s.lunch_open),
      parseTimeToMinutes(s.lunch_close) - s.order_cutoff_mins,
    ),
  );
  const dinnerCutoff = formatMinutes12h(
    Math.max(
      parseTimeToMinutes(s.dinner_open),
      parseTimeToMinutes(s.dinner_close) - s.order_cutoff_mins,
    ),
  );
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink text-cream/75">
      {/* Catering & Bulk Orders Highlight Strip */}
      <div className="border-b border-cream/10 bg-[#231F1C]">
        <div className="container-page flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#E3B988]">
              Celebrations &amp; Corporate Functions
            </p>
            <p className="mt-1 font-serif text-xl text-cream sm:text-2xl">
              {CATERING_BANNER_TEXT}
            </p>
          </div>
          <a
            href={whatsappHref(
              s.phone,
              "Hello Priya's Kitchen, I would like to enquire about catering / bulk orders.",
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-brass shrink-0"
          >
            Enquire for Catering
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="container-page py-16 sm:py-20">
        <div className="flex flex-col gap-8 border-b border-cream/10 pb-12 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-serif text-4xl font-medium text-cream sm:text-5xl">
              {s.restaurant_name}
            </p>
            <p className="mt-2.5 max-w-xl text-sm tracking-wide text-[#E3B988]">{s.tagline}</p>
            <p className="mt-2 font-serif text-base italic text-cream/55">
              &ldquo;A Meal for a Happier Day &middot; Good Food Takes Time&rdquo;
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/menu" className="btn btn-brass">
              Order Online
            </Link>
            <Link href="/book-table" className="btn btn-outline-light">
              Reserve a Table
            </Link>
          </div>
        </div>

        <div className="grid gap-10 pt-12 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Address & Social */}
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E3B988]">
              Visit &amp; Contact
            </h2>
            <address className="mt-5 text-sm not-italic leading-relaxed">{s.address}</address>
            <ul className="mt-5 space-y-2 text-sm">
              <li>
                <a href={telHref(s.phone)} className="link-underline text-cream">
                  {s.phone}
                </a>
              </li>
              <li>
                <a href={`mailto:${s.email}`} className="link-underline">
                  {s.email}
                </a>
              </li>
              {s.instagram_url && (
                <li>
                  <a
                    href={s.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-cream"
                  >
                    <span className="link-underline">@priyaskitchen_one</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Column 2: Split-Shift Hours */}
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E3B988]">
              Shift Timings (IST)
            </h2>
            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="text-cream">Lunch Shift</dt>
                <dd>
                  {formatTime12h(s.lunch_open)} &ndash; {formatTime12h(s.lunch_close)}{" "}
                  <span className="text-xs text-cream/50">(last online order {lunchCutoff})</span>
                </dd>
              </div>
              <div>
                <dt className="text-cream">Dinner Shift</dt>
                <dd>
                  {formatTime12h(s.dinner_open)} &ndash; {formatTime12h(s.dinner_close)}{" "}
                  <span className="text-xs text-cream/50">(last online order {dinnerCutoff})</span>
                </dd>
              </div>
              <div>
                <dt className="text-cream">Direct Delivery</dt>
                <dd>
                  Up to {s.max_delivery_radius_km} km &middot; Free above{" "}
                  {formatINR(s.free_delivery_above)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Column 3: FSSAI / GST */}
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E3B988]">
              Licences &amp; Hygiene
            </h2>
            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="text-cream">FSSAI Lic. No.</dt>
                <dd className="tabular-nums tracking-wide">{s.fssai_no}</dd>
              </div>
              <div>
                <dt className="text-cream">GSTIN</dt>
                <dd className="tabular-nums tracking-wide">{s.gstin}</dd>
              </div>
              <div>
                <dd className="text-xs leading-relaxed text-cream/50">
                  Dine-In &middot; Take Away &middot; Direct Delivery. Menu prices are exclusive of{" "}
                  {s.gst_percent}% GST.
                </dd>
              </div>
            </dl>
          </div>

          {/* Column 4: Quick Links */}
          <div>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E3B988]">
              Quick Links
            </h2>
            <ul className="mt-5 space-y-2.5 text-sm">
              {NAV_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="link-underline hover:text-cream">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={whatsappHref(s.phone, "Hello Priya's Kitchen, I have an enquiry.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-cream"
                >
                  <span className="link-underline">WhatsApp Order Desk</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-cream/10">
        <div className="container-page flex flex-col gap-4 py-6 text-xs text-cream/45 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="text-cream/55">
              &copy; {year} {s.restaurant_name} &mdash; By SBT (Sri Balaji Tiffins 1989),
              Dilsukhnagar, Hyderabad.
            </p>
            <p className="text-[11px] text-cream/40">Tasty &middot; Fresh &middot; Hygienic</p>
          </div>

          <nav aria-label="Legal and policy links" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/privacy-policy" className="link-underline hover:text-cream">
              Privacy Policy
            </Link>
            <Link href="/terms" className="link-underline hover:text-cream">
              Terms &amp; Conditions
            </Link>
            <Link href="/refund-policy" className="link-underline hover:text-cream">
              Refund Policy
            </Link>
            <Link href="/delivery-policy" className="link-underline hover:text-cream">
              Delivery Policy
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
