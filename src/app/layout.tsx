import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { getActiveCoupons, getSettings } from "@/lib/data";
import { SettingsProvider } from "@/context/SettingsContext";
import { CartProvider } from "@/context/CartContext";
import PublicChrome from "@/components/layout/PublicChrome";
import Footer from "@/components/layout/Footer";
import { brandImages } from "@/lib/mockData";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const title = `${settings.restaurant_name} — ${settings.tagline}`;
  const description =
    "Priya's Kitchen (By SBT - Sri Balaji Tiffins 1989) in Dilsukhnagar, Hyderabad. Order Hyderabadi Dum & Fry Piece Biryanis, Ghee Roast Pulaos, Telangana Curries & Starters online, or reserve a table.";
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: title, template: `%s — ${settings.restaurant_name}` },
    description,
    icons: {
      icon: "/icon.svg",
    },
    openGraph: {
      title,
      description,
      type: "website",
      locale: "en_IN",
      siteName: settings.restaurant_name,
      images: [{ url: brandImages.heroDish, width: 1600, height: 1067 }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#FAF7F2",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, coupons] = await Promise.all([getSettings(), getActiveCoupons()]);

  return (
    <html lang="en-IN" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body className="min-h-screen">
        <SettingsProvider settings={settings} coupons={coupons}>
          <CartProvider>
            <PublicChrome footer={<Footer />}>{children}</PublicChrome>
          </CartProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
