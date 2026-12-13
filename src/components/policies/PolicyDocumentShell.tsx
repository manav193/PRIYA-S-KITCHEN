import Link from "next/link";
import PageHeader from "@/components/ui/PageHeader";
import { telHref } from "@/lib/format";
import type { Settings } from "@/types/database";

interface PolicySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface PolicyDocumentShellProps {
  settings: Settings;
  eyebrow: string;
  title: React.ReactNode;
  intro: string;
  effectiveDate: string;
  sections: PolicySection[];
}

export default function PolicyDocumentShell({
  settings,
  eyebrow,
  title,
  intro,
  effectiveDate,
  sections,
}: PolicyDocumentShellProps) {
  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} intro={intro} />

      <section className="py-14 sm:py-20">
        <div className="container-page grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Editorial Policy Document */}
          <div className="border border-line bg-card p-7 sm:p-10 lg:col-span-8">
            <div className="border-b border-line pb-5 text-xs text-subtle">
              <span>Effective Date: {effectiveDate}</span>
              <span className="mx-2">&middot;</span>
              <span>
                Merchant: {settings.restaurant_name} ({settings.tagline})
              </span>
            </div>

            <div className="mt-8 space-y-8">
              {sections.map((section) => (
                <section key={section.heading} className="space-y-3">
                  <h2 className="font-serif text-2xl font-medium text-ink sm:text-3xl">
                    {section.heading}
                  </h2>
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-sm leading-relaxed text-muted sm:text-[15px]">
                      {p}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted sm:text-[15px]">
                      {section.bullets.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          </div>

          {/* Merchant Grievance & Compliance Card */}
          <aside className="space-y-5 border border-line bg-cream p-6 sm:p-7 lg:col-span-4 lg:sticky lg:top-24">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-brass">
              Merchant &amp; Support Desk
            </p>
            <h2 className="font-serif text-2xl font-medium text-ink">
              {settings.restaurant_name}
            </h2>
            <dl className="space-y-3 border-t border-line pt-4 text-xs leading-relaxed text-muted">
              <div>
                <dt className="font-semibold uppercase tracking-[0.14em] text-subtle">Address</dt>
                <dd className="mt-0.5 text-ink">{settings.address}</dd>
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-[0.14em] text-subtle">Phone</dt>
                <dd className="mt-0.5">
                  <a href={telHref(settings.phone)} className="font-medium text-ink underline">
                    {settings.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-[0.14em] text-subtle">Email</dt>
                <dd className="mt-0.5">
                  <a href={`mailto:${settings.email}`} className="font-medium text-ink underline">
                    {settings.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-[0.14em] text-subtle">
                  FSSAI &amp; GSTIN
                </dt>
                <dd className="mt-0.5 tabular-nums text-ink">
                  FSSAI: {settings.fssai_no}
                  <br />
                  GSTIN: {settings.gstin}
                </dd>
              </div>
            </dl>

            <div className="border-t border-line pt-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                All Policies
              </p>
              <ul className="mt-2.5 space-y-2 text-xs font-medium text-ink">
                <li>
                  <Link href="/privacy-policy" className="link-underline hover:text-brass">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="link-underline hover:text-brass">
                    Terms &amp; Conditions
                  </Link>
                </li>
                <li>
                  <Link href="/refund-policy" className="link-underline hover:text-brass">
                    Refund &amp; Cancellation Policy
                  </Link>
                </li>
                <li>
                  <Link href="/delivery-policy" className="link-underline hover:text-brass">
                    Delivery &amp; Shipping Policy
                  </Link>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
