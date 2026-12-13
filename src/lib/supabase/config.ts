/** Supabase & environment placeholder detection shared by browser + server clients. */

export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
export const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

export function isPlaceholderEnv(value: string | undefined | null): boolean {
  const clean = (value ?? "").trim().toLowerCase();
  if (!clean) return true;
  return (
    clean.includes("your-") ||
    clean.includes("example") ||
    clean.includes("xxxxxxxx")
  );
}

/**
 * True only when real credentials are present. Placeholder values from
 * `.env.example` (containing `your-`, `example`, or missing `https://`)
 * are treated as unconfigured so fallback data and Demo Mode keep working.
 */
export const isSupabaseConfigured =
  SUPABASE_URL.startsWith("https://") &&
  !isPlaceholderEnv(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 20 &&
  !isPlaceholderEnv(SUPABASE_ANON_KEY);
