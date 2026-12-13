/**
 * Real-time IST split-shift store timing & auto cut-off engine.
 *
 * Checks BOTH Lunch (default 12:00–16:00) and Dinner (default 19:00–23:59)
 * shifts in `Asia/Kolkata`, subtracting `order_cutoff_mins` (default 30m)
 * before the end of each shift.
 */
import type { Settings } from "@/types/database";

export const STORE_TIMEZONE = "Asia/Kolkata";
export const CLOSING_SOON_THRESHOLD_MINS = 45;

const MINUTES_PER_DAY = 24 * 60;

export type StoreState = "open" | "closing_soon" | "break" | "closed" | "paused";
export type ShiftName = "Lunch" | "Dinner";

export interface StoreStatus {
  isAcceptingOnlineOrders: boolean;
  isClosingSoon: boolean;
  /** Minutes left until the current shift's online-order cut-off (0 when closed/break). */
  minsRemaining: number;
  /** Concise status pill label for the Navbar. */
  statusLabel: string;
  state: StoreState;
  activeShift: ShiftName | null;
  nextShift: ShiftName;
  /** Next opening time label, e.g. "7:00 PM" during afternoon break or "12:00 PM" overnight. */
  opensAtLabel: string;
  /** Current (or next) shift's online-order cut-off label, e.g. "3:30 PM" or "11:29 PM". */
  cutoffLabel: string;
  lunchWindowLabel: string;
  lunchCutoffLabel: string;
  dinnerWindowLabel: string;
  dinnerCutoffLabel: string;
}

export type TimingSettings = Pick<
  Settings,
  | "opening_time"
  | "closing_time"
  | "lunch_open"
  | "lunch_close"
  | "dinner_open"
  | "dinner_close"
  | "order_cutoff_mins"
  | "is_online_open"
>;

/** "23:59" | "23:59:00" -> minutes since midnight. */
export function parseTimeToMinutes(time: string): number {
  const [h = "0", m = "0"] = (time || "00:00").trim().split(":");
  const hours = Number.parseInt(h, 10);
  const minutes = Number.parseInt(m, 10);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return (((hours * 60 + minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

/** Minutes since midnight -> "12:00 PM" / "7:00 PM" / "11:59 PM". */
export function formatMinutes12h(totalMinutes: number): string {
  const mins = ((totalMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatTime12h(time: string): string {
  return formatMinutes12h(parseTimeToMinutes(time));
}

/** Current wall-clock minutes since midnight in IST (`Asia/Kolkata`). */
export function getISTMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: STORE_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return (hour % 24) * 60 + minute;
}

/** Today's date in IST as YYYY-MM-DD. */
export function getISTDateString(now: Date = new Date(), addDays = 0): string {
  const shifted = new Date(now.getTime() + addDays * MINUTES_PER_DAY * 60_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: STORE_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted);
}

function formatRemaining(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function getStoreStatus(settings: TimingSettings, now: Date = new Date()): StoreStatus {
  const lunchOpen = parseTimeToMinutes(settings.lunch_open || settings.opening_time || "12:00");
  const lunchClose = parseTimeToMinutes(settings.lunch_close || "16:00");
  const dinnerOpen = parseTimeToMinutes(settings.dinner_open || "19:00");
  let dinnerClose = parseTimeToMinutes(settings.dinner_close || settings.closing_time || "23:59");
  if (dinnerClose <= dinnerOpen) dinnerClose += MINUTES_PER_DAY;

  const cutoffMins = Math.max(0, settings.order_cutoff_mins ?? 30);
  const lunchCutoff = Math.max(lunchOpen, lunchClose - cutoffMins);
  const dinnerCutoff = Math.max(dinnerOpen, dinnerClose - cutoffMins);

  const lunchOpenLabel = formatMinutes12h(lunchOpen);
  const lunchCloseLabel = formatMinutes12h(lunchClose);
  const lunchCutoffLabel = formatMinutes12h(lunchCutoff);
  const dinnerOpenLabel = formatMinutes12h(dinnerOpen);
  const dinnerCloseLabel = formatMinutes12h(dinnerClose);
  const dinnerCutoffLabel = formatMinutes12h(dinnerCutoff);

  const lunchWindowLabel = `${lunchOpenLabel} – ${lunchCloseLabel}`;
  const dinnerWindowLabel = `${dinnerOpenLabel} – ${dinnerCloseLabel}`;

  const rawCurrent = getISTMinutes(now);
  let current = rawCurrent;
  if (dinnerClose > MINUTES_PER_DAY && rawCurrent < lunchOpen && rawCurrent + MINUTES_PER_DAY < dinnerClose) {
    current = rawCurrent + MINUTES_PER_DAY;
  }

  const shared = {
    lunchWindowLabel,
    lunchCutoffLabel,
    dinnerWindowLabel,
    dinnerCutoffLabel,
  };

  // 1. Emergency Pause toggled by Admin
  if (!settings.is_online_open) {
    const inAfternoon = rawCurrent >= lunchCutoff && rawCurrent < dinnerOpen;
    return {
      ...shared,
      isAcceptingOnlineOrders: false,
      isClosingSoon: false,
      minsRemaining: 0,
      state: "paused",
      activeShift: null,
      nextShift: inAfternoon ? "Dinner" : "Lunch",
      opensAtLabel: inAfternoon ? dinnerOpenLabel : lunchOpenLabel,
      cutoffLabel: inAfternoon ? dinnerCutoffLabel : lunchCutoffLabel,
      statusLabel: "Online Orders Paused",
    };
  }

  // 2. Active Lunch Shift
  if (current >= lunchOpen && current < lunchCutoff) {
    const minsRemaining = lunchCutoff - current;
    const isClosingSoon = minsRemaining <= CLOSING_SOON_THRESHOLD_MINS;
    return {
      ...shared,
      isAcceptingOnlineOrders: true,
      isClosingSoon,
      minsRemaining,
      state: isClosingSoon ? "closing_soon" : "open",
      activeShift: "Lunch",
      nextShift: "Dinner",
      opensAtLabel: dinnerOpenLabel,
      cutoffLabel: lunchCutoffLabel,
      statusLabel: isClosingSoon
        ? `Lunch orders close in ${formatRemaining(minsRemaining)}`
        : "Delivering Now • Lunch",
    };
  }

  // 3. Active Dinner Shift
  if (current >= dinnerOpen && current < dinnerCutoff) {
    const minsRemaining = dinnerCutoff - current;
    const isClosingSoon = minsRemaining <= CLOSING_SOON_THRESHOLD_MINS;
    return {
      ...shared,
      isAcceptingOnlineOrders: true,
      isClosingSoon,
      minsRemaining,
      state: isClosingSoon ? "closing_soon" : "open",
      activeShift: "Dinner",
      nextShift: "Lunch",
      opensAtLabel: lunchOpenLabel,
      cutoffLabel: dinnerCutoffLabel,
      statusLabel: isClosingSoon
        ? `Dinner orders close in ${formatRemaining(minsRemaining)}`
        : "Delivering Now • Dinner",
    };
  }

  // 4. Afternoon Break (between Lunch cut-off and Dinner open, e.g. 3:30 PM – 7:00 PM)
  if (rawCurrent >= lunchCutoff && rawCurrent < dinnerOpen) {
    return {
      ...shared,
      isAcceptingOnlineOrders: false,
      isClosingSoon: false,
      minsRemaining: 0,
      state: "break",
      activeShift: null,
      nextShift: "Dinner",
      opensAtLabel: dinnerOpenLabel,
      cutoffLabel: dinnerCutoffLabel,
      statusLabel: `Next shift opens at ${dinnerOpenLabel}`,
    };
  }

  // 5. Before Lunch or after Dinner cut-off
  return {
    ...shared,
    isAcceptingOnlineOrders: false,
    isClosingSoon: false,
    minsRemaining: 0,
    state: "closed",
    activeShift: null,
    nextShift: "Lunch",
    opensAtLabel: lunchOpenLabel,
    cutoffLabel: lunchCutoffLabel,
    statusLabel: `Online Orders Closed • Opens ${lunchOpenLabel}`,
  };
}
