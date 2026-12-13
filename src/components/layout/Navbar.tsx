"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu as MenuIcon, Phone, ShoppingBag, X } from "lucide-react";
import { NAV_LINKS } from "@/lib/constants";
import { useCart } from "@/context/CartContext";
import { useSettings } from "@/context/SettingsContext";
import { cn, telHref } from "@/lib/format";
import StoreStatusPill from "./StoreStatusPill";

export default function Navbar() {
  const pathname = usePathname();
  const settings = useSettings();
  const { itemCount, openCart, isHydrated } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile sheet on navigation.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const count = isHydrated ? itemCount : 0;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b bg-cream/95 backdrop-blur-md transition-colors duration-300",
        scrolled ? "border-line" : "border-transparent",
      )}
    >
      <div className="container-page flex h-[72px] items-center justify-between gap-6 xl:h-[76px]">
        {/* Wordmark */}
        <Link
          href="/"
          className="group flex flex-col leading-none"
          aria-label={`${settings.restaurant_name} — home`}
        >
          <span className="font-serif text-[26px] font-semibold tracking-tight text-ink sm:text-[28px]">
            {settings.restaurant_name}
          </span>
          <span className="mt-1 text-[9px] font-semibold uppercase tracking-[0.26em] text-brass">
            By SBT &middot; Est. 1989 &middot; Hyderabad
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-6 xl:gap-7">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className={cn(
                    "relative py-2 text-[13px] font-medium tracking-wide transition-colors",
                    isActive(link.href) ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  {link.label}
                  <span
                    className={cn(
                      "absolute inset-x-0 -bottom-0.5 h-px origin-left bg-brass transition-transform duration-300",
                      isActive(link.href) ? "scale-x-100" : "scale-x-0",
                    )}
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <StoreStatusPill className="hidden xl:inline-flex" />
          <button
            type="button"
            onClick={openCart}
            className="relative inline-flex h-10 items-center gap-2 border border-ink px-3.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-ink transition-colors hover:bg-ink hover:text-cream"
            aria-label={`Open your order, ${count} ${count === 1 ? "item" : "items"}`}
          >
            <ShoppingBag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Bag</span>
            <span
              className={cn(
                "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums tracking-normal",
                count > 0 ? "bg-brass text-white" : "bg-line text-muted",
              )}
            >
              {count}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center text-ink lg:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      {/* Status strip for screens where the pill does not fit in the bar */}
      <div className="flex h-8 items-center justify-center border-t border-line bg-sand/70 xl:hidden">
        <StoreStatusPill variant="strip" />
      </div>

      {/* Mobile sheet */}
      {mobileOpen && (
        <div id="mobile-nav" className="animate-fade-in border-t border-line bg-cream lg:hidden">
          <nav aria-label="Mobile" className="container-page py-6">
            <ul className="divide-y divide-line border-y border-line">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between py-4 font-serif text-2xl",
                      isActive(link.href) ? "text-brass" : "text-ink",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Link href="/menu" className="btn btn-primary">
                Order Online
              </Link>
              <a href={telHref(settings.phone)} className="btn btn-outline">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                Call
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
