import type { Metadata } from "next";
import { getGallery } from "@/lib/data";
import PageHeader from "@/components/ui/PageHeader";
import GalleryShowcase from "@/components/gallery/GalleryShowcase";

export const metadata: Metadata = {
  title: "Gallery",
  description:
    "Inside Priya's Kitchen (By SBT - Sri Balaji Tiffins 1989) in Dilsukhnagar, Hyderabad — our dining hall, freshly unsealed dum biryanis, wok pass and catering celebrations.",
};

export default async function GalleryPage() {
  const images = await getGallery();

  return (
    <>
      <PageHeader
        eyebrow="Dilsukhnagar • Visual Chronicle"
        title={
          <>
            Rooms, Plates &amp; <span className="italic font-normal">Celebrations</span>
          </>
        }
        intro="Glimpses of service in our Dilsukhnagar dining hall, freshly unsealed Hyderabadi dum handis, high-flame wok starters and family catering functions."
      />
      <GalleryShowcase images={images} />
    </>
  );
}
