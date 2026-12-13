import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import {
  isPlaceholderEnv,
  isSupabaseConfigured,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from "./config";

/**
 * Cookie-aware server client for Server Components, Route Handlers and Server
 * Actions that need the visitor's auth session (used by staff/admin phases).
 * Calling this opts the route into dynamic rendering.
 */
export async function createClient(): Promise<SupabaseClient<Database> | null> {
  if (!isSupabaseConfigured) return null;
  const cookieStore = await cookies();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component — middleware refreshes sessions instead.
        }
      },
    },
  });
}

/**
 * Session-less client for public, cacheable reads (menu, gallery, reviews,
 * settings) and anonymous inserts guarded by RLS (reservations, reviews).
 * Does not touch cookies, so pages stay statically renderable / ISR-friendly.
 */
export function createPublicClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null;
  return createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Elevated server-only client using `SUPABASE_SERVICE_ROLE_KEY` (bypasses RLS).
 * Use strictly inside trusted Route Handlers (webhooks, payment verification,
 * single-order tracking lookup, and health checks).
 */
export function createServiceClient(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null;
  const rawServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!rawServiceKey || isPlaceholderEnv(rawServiceKey)) return null;
  return createSupabaseClient<Database>(SUPABASE_URL, rawServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
