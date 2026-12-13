import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <section className="py-24 sm:py-32">
      <div className="container-page max-w-2xl text-center">
        <p className="eyebrow justify-center">404 &middot; Page Not Found</p>
        <h1 className="display mt-4 text-5xl text-ink sm:text-6xl">
          This table hasn&rsquo;t been <span className="italic font-normal">set</span>.
        </h1>
        <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-muted sm:text-base">
          The page you are looking for may have moved. Explore our kitchen menu or return to the
          main dining room.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link href="/" className="btn btn-primary">
            Return Home
          </Link>
          <Link href="/menu" className="btn btn-outline">
            Explore the Menu
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
