import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Phone } from "lucide-react";
import { getApprovedReviews, getBestsellers, getSettings } from "@/lib/data";
import { CATERING_BANNER_TEXT } from "@/lib/constants";
import { brandImages } from "@/lib/mockData";
import { formatINR, telHref, whatsappHref } from "@/lib/format";
import { formatTime12h } from "@/lib/storeStatus";
import SectionHeading from "@/components/ui/SectionHeading";
import SignatureDishCard from "@/components/menu/SignatureDishCard";
import StarRating from "@/components/ui/StarRating";

const CRAFTSMANSHIP_PILLARS = [
  {
    numeral: "01",
    subtitle: "SBT 1989 Heritage",
    title: "Over three decades of honest, hygienic Hyderabad hospitality",
    body: "Rooted in the Sri Balaji Tiffins 1989 legacy, Priya's Kitchen carries forward strict daily hygiene, fresh produce selection and zero-shortcut masala preparation in the heart of Dilsukhnagar.",
  },
  {
    numeral: "02",
    subtitle: "Single, Full & Family",
    title: "Handi Dum Biryanis, Ghee Roast Pulaos & Telangana gravies",
    body: "From solo Single portions to generous Family Packs that anchor Sunday tables, every biryani, gongura curry and wok starter is cooked fresh per shift because good food takes time.",
  },
  {
    numeral: "03",
    subtitle: "Dine-In, Takeaway & Catering",
    title: "Warm family dining, direct delivery & bulk function catering",
    body: "Join us across our Lunch (12:00 PM – 4:00 PM) and Dinner (7:00 PM – 11:59 PM) shifts, order direct with free delivery above ₹499, or book bespoke catering for office and family functions.",
  },
] as const;

export default async function HomePage() {
  const [settings, bestsellers, reviews] = await Promise.all([
    getSettings(),
    getBestsellers(6),
    getApprovedReviews(),
  ]);

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 4.9;

  const mapEmbedSrc =
    settings.google_maps_embed_url ||
    `https://maps.google.com/maps?q=${settings.lat},${settings.lng}&z=15&output=embed`;

  const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const siteUrl =
    rawSiteUrl && rawSiteUrl.startsWith("http")
      ? rawSiteUrl
      : "https://priya-s-kitchen-blond.vercel.app";
  const allDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  const restaurantJsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: settings.restaurant_name,
    description: settings.tagline,
    url: siteUrl,
    image: brandImages.heroDish,
    telephone: settings.phone,
    email: settings.email,
    servesCuisine: ["Hyderabadi", "Andhra", "North Indian", "Indo-Chinese"],
    priceRange: "₹₹",
    acceptsReservations: true,
    hasMenu: `${siteUrl}/menu`,
    address: {
      "@type": "PostalAddress",
      streetAddress: "Dilsukhnagar",
      addressLocality: "Hyderabad",
      addressRegion: "Telangana",
      postalCode: "500036",
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: settings.lat,
      longitude: settings.lng,
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: allDays,
        opens: settings.lunch_open.slice(0, 5),
        closes: settings.lunch_close.slice(0, 5),
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: allDays,
        opens: settings.dinner_open.slice(0, 5),
        closes: settings.dinner_close.slice(0, 5),
      },
    ],
    sameAs: settings.instagram_url ? [settings.instagram_url] : [],
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: Number(avgRating.toFixed(1)),
      reviewCount: Math.max(1, reviews.length),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantJsonLd) }}
      />
      {/* ================================================================ */}
      {/* 1. Split Editorial Hero                                          */}
      {/* ================================================================ */}
      <section className="border-b border-line">
        <div className="container-page py-12 sm:py-16 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7 lg:pr-6">
              <p className="eyebrow eyebrow-rule">
                Dilsukhnagar, Hyderabad &middot; By SBT &ndash; Sri Balaji Tiffins 1989
              </p>

              <h1 className="display mt-6 text-[2.85rem] text-ink sm:text-6xl lg:text-[4.35rem]">
                Hyderabadi <span className="italic font-normal text-brass">dum biryanis</span>,
                ghee-roast pulaos &amp; regional kitchens.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-[17px]">
                {settings.tagline}. Served across Single, Full and Family portions for our
                Dilsukhnagar dining hall, takeaway counter and direct home delivery.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link href="/menu" className="btn btn-primary">
                  Order Online
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link href="/book-table" className="btn btn-outline">
                  Reserve a Table
                </Link>
              </div>

              <dl className="mt-12 grid grid-cols-1 gap-5 border-t border-line pt-7 sm:grid-cols-3 sm:gap-6">
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                    Lunch &amp; Dinner Shifts
                  </dt>
                  <dd className="mt-1.5 font-serif text-base font-medium text-ink sm:text-lg">
                    {formatTime12h(settings.lunch_open)}&ndash;{formatTime12h(settings.lunch_close)}{" "}
                    &amp; {formatTime12h(settings.dinner_open)}&ndash;
                    {formatTime12h(settings.dinner_close)}
                  </dd>
                </div>
                <div className="sm:border-l sm:border-line sm:pl-6">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                    Free Direct Delivery
                  </dt>
                  <dd className="mt-1.5 font-serif text-base font-medium text-ink sm:text-lg">
                    Orders above {formatINR(settings.free_delivery_above)} &middot;{" "}
                    {settings.max_delivery_radius_km} km
                  </dd>
                </div>
                <div className="sm:border-l sm:border-line sm:pl-6">
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-subtle">
                    Guest Rating
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-2 font-serif text-base font-medium text-ink sm:text-lg">
                    <span>{avgRating.toFixed(1)} / 5</span>
                    <span className="font-sans text-xs text-muted">
                      ({reviews.length} reviews)
                    </span>
                  </dd>
                </div>
              </dl>
            </div>

            {/* Asymmetric Fine-Dining Photography Composition */}
            <div className="lg:col-span-5">
              <div className="relative">
                <div className="relative aspect-[4/5] w-full overflow-hidden border border-line bg-sand">
                  <Image
                    src={brandImages.heroDish}
                    alt="Hyderabadi dum biryani served in brass handi at Priya's Kitchen, Dilsukhnagar"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className="object-cover"
                  />
                </div>

                <div className="mt-4 grid grid-cols-12 items-center gap-4 border border-line bg-card p-3 sm:mt-0 sm:w-72 sm:-translate-y-10 sm:translate-x-4 lg:-translate-x-8">
                  <div className="relative col-span-5 aspect-square overflow-hidden bg-sand">
                    <Image
                      src={brandImages.heroInterior}
                      alt="Dining hall at Priya's Kitchen"
                      fill
                      sizes="120px"
                      className="object-cover"
                    />
                  </div>
                  <div className="col-span-7 pr-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
                      A Meal For A Happier Day
                    </p>
                    <p className="mt-1 font-serif text-base leading-snug text-ink">
                      Dine-In, Takeaway, Delivery &amp; Party Catering
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. Curated Chef's Signature Dishes (with Portion Picker)         */}
      {/* ================================================================ */}
      <section className="border-b border-line py-20 sm:py-24">
        <div className="container-page">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeading
              eyebrow="Our Signatures • A Class Apart"
              title={
                <>
                  Dilsukhnagar favourites from the{" "}
                  <span className="italic font-normal">dum handi &amp; tawa</span>
                </>
              }
              intro="Choose Single, Full or Family portions directly below, or explore all 90 dishes across our 10 kitchen sections."
            />
            <Link
              href="/menu"
              className="inline-flex items-center gap-2 self-start text-xs font-semibold uppercase tracking-[0.18em] text-ink sm:self-end"
            >
              <span className="link-underline">Explore Full 90-Dish Menu</span>
              <ArrowRight className="h-3.5 w-3.5 text-brass" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {bestsellers.map((dish) => (
              <SignatureDishCard key={dish.id} dish={dish} />
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 3. Hospitality & Craftsmanship (3 Clean Editorial Pillars)       */}
      {/* ================================================================ */}
      <section className="border-b border-line bg-sand/50 py-20 sm:py-24">
        <div className="container-page">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <SectionHeading
                eyebrow="By SBT • Sri Balaji Tiffins 1989"
                title={
                  <>
                    Good food takes time.{" "}
                    <span className="italic font-normal">Tasty, fresh &amp; hygienic.</span>
                  </>
                }
              />
            </div>
            <p className="text-[15px] leading-relaxed text-muted lg:col-span-5">
              Built on the trust earned by Sri Balaji Tiffins since 1989, Priya&rsquo;s Kitchen
              combines generous Telangana and Andhra flavours with spotless kitchen discipline.
            </p>
          </div>

          <div className="mt-14 grid border-t border-line lg:grid-cols-3">
            {CRAFTSMANSHIP_PILLARS.map((pillar, idx) => (
              <div
                key={pillar.numeral}
                className={
                  idx === 0
                    ? "py-8 lg:pr-10"
                    : idx === 1
                      ? "border-t border-line py-8 lg:border-l lg:border-t-0 lg:px-10"
                      : "border-t border-line py-8 lg:border-l lg:border-t-0 lg:pl-10"
                }
              >
                <div className="flex items-baseline justify-between border-b border-line pb-4">
                  <span className="font-serif text-3xl italic text-brass">{pillar.numeral}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-subtle">
                    {pillar.subtitle}
                  </span>
                </div>
                <h3 className="mt-6 font-serif text-[26px] font-medium leading-snug text-ink">
                  {pillar.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">{pillar.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-12">
            <div className="relative aspect-[16/10] overflow-hidden border border-line bg-card lg:col-span-7">
              <Image
                src={brandImages.chefFire}
                alt="High-flame wok and handi preparation at Priya's Kitchen"
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="object-cover"
              />
            </div>
            <div className="flex flex-col justify-between border border-line bg-card p-8 sm:p-10 lg:col-span-5">
              <div>
                <StarRating rating={5} size={15} />
                <blockquote className="mt-5 font-serif text-2xl italic leading-snug text-ink sm:text-[26px]">
                  &ldquo;Best Chicken Fry Piece Biryani in Dilsukhnagar! You can taste the SBT 1989
                  quality — fresh masala, zero excess oil, and the Family Pack easily fed four of
                  us.&rdquo;
                </blockquote>
              </div>
              <div className="mt-8 flex items-center justify-between border-t border-line pt-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink">
                    Karthik Goud
                  </p>
                  <p className="mt-0.5 text-xs text-subtle">Dilsukhnagar Regular</p>
                </div>
                <Link
                  href="/reviews"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-brass"
                >
                  <span className="link-underline">Read Guestbook</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 4. Location, Split-Shift Timings, Catering & Embedded Map        */}
      {/* ================================================================ */}
      <section className="py-20 sm:py-24">
        <div className="container-page">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between border border-line bg-card p-8 sm:p-10 lg:col-span-5">
              <div>
                <p className="eyebrow eyebrow-rule">Visit, Delivery &amp; Catering</p>
                <h2 className="display mt-4 text-4xl text-ink sm:text-5xl">
                  Dilsukhnagar, <span className="italic font-normal">Hyderabad</span>
                </h2>

                <address className="mt-4 text-sm not-italic leading-relaxed text-muted">
                  {settings.address}
                </address>

                <dl className="mt-7 divide-y divide-line border-y border-line text-sm">
                  <div className="flex items-baseline justify-between gap-4 py-3.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">
                      Lunch Shift
                    </dt>
                    <dd className="font-medium text-ink">
                      {formatTime12h(settings.lunch_open)} &ndash;{" "}
                      {formatTime12h(settings.lunch_close)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">
                      Dinner Shift
                    </dt>
                    <dd className="font-medium text-ink">
                      {formatTime12h(settings.dinner_open)} &ndash;{" "}
                      {formatTime12h(settings.dinner_close)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">
                      Free Delivery
                    </dt>
                    <dd className="font-medium text-ink">
                      Orders above {formatINR(settings.free_delivery_above)} (within{" "}
                      {settings.max_delivery_radius_km} km)
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3.5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">
                      Instagram
                    </dt>
                    <dd>
                      <a
                        href={settings.instagram_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-brass underline"
                      >
                        @priyaskitchen_one
                      </a>
                    </dd>
                  </div>
                </dl>

                {/* Catering Callout */}
                <div className="mt-6 border border-brass/30 bg-brass-tint p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-brass">
                    Bulk &amp; Event Orders
                  </p>
                  <p className="mt-1 font-serif text-lg font-medium text-ink">
                    {CATERING_BANNER_TEXT}
                  </p>
                </div>
              </div>

              <div className="mt-7 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <a href={telHref(settings.phone)} className="btn btn-primary px-4">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    Call {settings.phone}
                  </a>
                  <a
                    href={whatsappHref(
                      settings.phone,
                      "Hello Priya's Kitchen Dilsukhnagar, I would like to enquire about dining / catering.",
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline px-4"
                  >
                    WhatsApp Desk
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            <div className="min-h-[380px] overflow-hidden border border-line bg-sand lg:col-span-7">
              <iframe
                title={`Map showing ${settings.restaurant_name} in Dilsukhnagar, Hyderabad`}
                src={mapEmbedSrc}
                className="h-full min-h-[380px] w-full border-0 grayscale-[20%] contrast-[98%]"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
