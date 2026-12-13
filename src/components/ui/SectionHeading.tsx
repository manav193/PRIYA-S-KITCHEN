import { cn } from "@/lib/format";

interface SectionHeadingProps {
  eyebrow?: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  align?: "left" | "center";
  tone?: "dark" | "light";
  className?: string;
  as?: "h1" | "h2";
}

export default function SectionHeading({
  eyebrow,
  title,
  intro,
  align = "left",
  tone = "dark",
  className,
  as: Tag = "h2",
}: SectionHeadingProps) {
  return (
    <div className={cn(align === "center" && "mx-auto text-center", "max-w-2xl", className)}>
      {eyebrow && (
        <p className={cn("eyebrow", align === "left" && "eyebrow-rule", tone === "light" && "text-[#E3B988]")}>
          {eyebrow}
        </p>
      )}
      <Tag
        className={cn(
          "display mt-4 text-[2.5rem] sm:text-5xl lg:text-[3.5rem]",
          tone === "light" ? "text-cream" : "text-ink",
        )}
      >
        {title}
      </Tag>
      {intro && (
        <p
          className={cn(
            "mt-5 text-[15px] leading-relaxed sm:text-base",
            tone === "light" ? "text-cream/70" : "text-muted",
          )}
        >
          {intro}
        </p>
      )}
    </div>
  );
}
