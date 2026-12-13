import { cn } from "@/lib/format";

interface VegMarkProps {
  isVeg: boolean;
  size?: number;
  className?: string;
}

/**
 * Standard Indian FSSAI green / brown square-dot dietary symbol.
 */
export default function VegMark({ isVeg, size = 14, className }: VegMarkProps) {
  const color = isVeg ? "var(--color-veg)" : "var(--color-nonveg)";
  const label = isVeg ? "Vegetarian" : "Non-vegetarian";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      role="img"
      aria-label={label}
      className={cn("shrink-0", className)}
    >
      <title>{label}</title>
      <rect
        x="0.75"
        y="0.75"
        width="14.5"
        height="14.5"
        rx="1.5"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
      />
      <circle cx="8" cy="8" r="3.75" fill={color} />
    </svg>
  );
}
