"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import CartDrawer from "@/components/cart/CartDrawer";

/**
 * Renders public customer chrome (Navbar, Footer slot, CartDrawer) only on
 * customer-facing routes. `/login` and `/admin/*` use their own dedicated
 * executive staff chrome, maintaining strict Customer/Admin separation.
 */
export default function PublicChrome({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const pathname = usePathname();
  const isStaffRoute = pathname.startsWith("/admin") || pathname.startsWith("/login");

  if (isStaffRoute) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink focus:px-4 focus:py-2 focus:text-cream"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="flex-1">
        {children}
      </main>
      {footer}
      <CartDrawer />
    </div>
  );
}
