import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createPublicClient, createServiceClient } from "@/lib/supabase/server";
import { STORE_TIMEZONE } from "@/lib/storeStatus";

export const dynamic = "force-dynamic";

function formatISTTimestamp(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: STORE_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(now);
}

export async function GET() {
  const istTime = formatISTTimestamp();

  if (!isSupabaseConfigured) {
    return NextResponse.json({
      ok: true,
      db: "demo",
      istTime,
    });
  }

  const client = createServiceClient() ?? createPublicClient();
  if (!client) {
    return NextResponse.json(
      { ok: false, db: "unconfigured", istTime },
      { status: 503 },
    );
  }

  const { error } = await client.from("settings").select("id").limit(1);
  if (error) {
    return NextResponse.json(
      { ok: false, db: "error", error: error.message, istTime },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    db: "connected",
    istTime,
  });
}
