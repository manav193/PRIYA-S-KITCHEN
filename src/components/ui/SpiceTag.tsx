import type { SpiceLevel } from "@/types/database";
import { cn } from "@/lib/format";

const LEVELS: Record<SpiceLevel, { n: number; label: string }> = {
  mild: { n: 1, label: "Mild" },
  medium: { n: 2, label: "Medium" },
  spicy: { n: 3, label: "Spicy" },
};

export default function SpiceTag({ level, className }: { level: SpiceLevel; className?: string }) {
  const { n, label } = LEVELS[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle",
        className,
      )}
      aria-label={`Spice level: ${label}`}
    >
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn("w-[3px] rounded-[1px]", i <= n ? "bg-brass" : "bg-line-strong")}
            style={{ height: 4 + i * 2 }}
          />
        ))}
      </span>
      {label}
    </span>
  );
}
