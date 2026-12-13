import Image from "next/image";
import { cn } from "@/lib/format";

interface PageHeaderProps {
  eyebrow: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  image?: string;
  imageAlt?: string;
  children?: React.ReactNode;
}

/** Editorial page masthead: text on cream, optional wide photograph band beneath. */
export default function PageHeader({ eyebrow, title, intro, image, imageAlt = "", children }: PageHeaderProps) {
  return (
    <header className="border-b border-line">
      <div className={cn("container-page pt-14 sm:pt-20", image ? "pb-10" : "pb-14 sm:pb-16")}>
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="eyebrow eyebrow-rule">{eyebrow}</p>
            <h1 className="display mt-5 text-5xl sm:text-6xl lg:text-7xl">{title}</h1>
          </div>
          {intro && (
            <p className="text-[15px] leading-relaxed text-muted lg:col-span-5 lg:pb-2">{intro}</p>
          )}
        </div>
        {children}
      </div>
      {image && (
        <div className="relative h-56 w-full sm:h-72 lg:h-80">
          <Image src={image} alt={imageAlt} fill priority sizes="100vw" className="object-cover" />
        </div>
      )}
    </header>
  );
}
