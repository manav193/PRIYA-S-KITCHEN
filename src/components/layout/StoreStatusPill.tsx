"use client";

import { useStoreStatus } from "@/context/SettingsContext";
import { cn } from "@/lib/format";
import type { StoreState } from "@/lib/storeStatus";

const DOT: Record<StoreState, string> = {
  open: "bg-emerald-600",
  closing_soon: "bg-amber-500",
  break: "bg-amber-600",
  closed: "bg-red-700/70",
  paused: "bg-red-700/70",
};

const HALO: Record<StoreState, string> = {
  open: "bg-emerald-600/20",
  closing_soon: "bg-amber-500/25",
  break: "bg-amber-600/20",
  closed: "bg-red-700/10",
  paused: "bg-red-700/10",
};

interface StoreStatusPillProps {
  variant?: "pill" | "strip";
  className?: string;
}

/** Live IST split-shift online-ordering status pill. */
export default function StoreStatusPill({ variant = "pill", className }: StoreStatusPillProps) {
  const status = useStoreStatus();

  const dot = status ? (
    <span className="relative flex h-2.5 w-2.5 items-center justify-center" aria-hidden="true">
      <span
        className={cn("absolute inset-0 rounded-full", HALO[status.state])}
        style={{ transform: "scale(1.9)" }}
      />
      <span className={cn("relative h-1.5 w-1.5 rounded-full", DOT[status.state])} />
    </span>
  ) : (
    <span className="h-1.5 w-1.5 rounded-full bg-line-strong" aria-hidden="true" />
  );

  const label = status?.statusLabel ?? "Checking kitchen hours";
  const textTone =
    status?.state === "closed" || status?.state === "paused"
      ? "text-muted"
      : status?.state === "closing_soon" || status?.state === "break"
        ? "text-amber-900"
        : "text-ink";

  if (variant === "strip") {
    return (
      <div
        className={cn(
          "flex items-center justify-center gap-2.5 text-[11px] font-medium tracking-wide",
          textTone,
          className,
        )}
        role="status"
        aria-live="polite"
      >
        {dot}
        <span>{label}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex h-9 items-center gap-2.5 whitespace-nowrap border border-line bg-card px-3.5 text-[12px] font-medium",
        textTone,
        className,
      )}
      role="status"
      aria-live="polite"
    >
      {dot}
      <span>{label}</span>
    </div>
  );
}
