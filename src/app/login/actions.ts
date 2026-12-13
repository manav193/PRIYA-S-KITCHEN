"use server";

import { cookies } from "next/headers";
import { DEMO_AUTH_COOKIE } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

function sanitizeNextPath(raw?: string): string {
  if (!raw || !raw.startsWith("/admin")) return "/admin";
  return raw;
}

export async function enterDemoModeAction(
  nextPath?: string,
): Promise<{ ok: true; redirectTo: string } | { ok: false; error: string }> {
  if (isSupabaseConfigured) {
    return {
      ok: false,
      error: "Supabase credentials are configured. Please sign in with your staff email and password.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(DEMO_AUTH_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 24 hours
  });

  return { ok: true, redirectTo: sanitizeNextPath(nextPath) };
}

export async function signOutAdminAction(): Promise<{ ok: true }> {
  const cookieStore = await cookies();
  cookieStore.delete(DEMO_AUTH_COOKIE);

  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase?.auth.signOut();
  }

  return { ok: true };
}
