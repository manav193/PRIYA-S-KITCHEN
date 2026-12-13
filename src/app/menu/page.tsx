import type { Metadata } from "next";
import { getMenuItems, getSettings } from "@/lib/data";
import { formatINR } from "@/lib/format";
import { formatTime12h } from "@/lib/storeStatus";
import PageHeader from "@/components/ui/PageHeader";
import MenuCatalog from "@/components/menu/MenuCatalog";

export const metadata: Metadata = {
  title: "Official Menu & Online Ordering",
  description:
    "Full Priya's Kitchen Dilsukhnagar menu — Starters, Special Starters, Single/Full/Family Dum & Fry Piece Biryanis, Ghee Roast Pulaos, Telangana Curries, Fried Rice, Noodles & Rotis.",
};

export default async function MenuPage() {
  const [items, settings] = await Promise.all([getMenuItems(), getSettings()]);

  return (
    <>
      <PageHeader
        eyebrow="By SBT • Sri Balaji Tiffins 1989"
        title={
          <>
            Official <span className="italic font-normal">Kitchen</span> Menu
          </>
        }
        intro={`Lunch (${formatTime12h(settings.lunch_open)} – ${formatTime12h(settings.lunch_close)}) & Dinner (${formatTime12h(settings.dinner_open)} – ${formatTime12h(settings.dinner_close)}) shifts. Choose Single, Full or Family portions — FREE direct delivery on orders above ${formatINR(settings.free_delivery_above)}.`}
      />
      <MenuCatalog items={items} />
    </>
  );
}
