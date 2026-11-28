import { NextResponse } from "next/server";
import {
  getSupabaseKeyType,
  getSupabaseUrl,
  isSupabaseConfigured,
} from "@/lib/supabase/env";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        supabaseConfigured: false,
        error: "Missing NEXT_PUBLIC_SUPABASE_URL or API key",
      },
      { status: 503 },
    );
  }

  const url = getSupabaseUrl();
  const keyType = getSupabaseKeyType();

  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
          "",
      },
      cache: "no-store",
    });

    return NextResponse.json({
      ok: res.ok,
      supabaseConfigured: true,
      projectHost: new URL(url).host,
      keyType,
      authReachable: res.ok,
      status: res.status,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        supabaseConfigured: true,
        projectHost: new URL(url).host,
        keyType,
        authReachable: false,
        error: err instanceof Error ? err.message : "Unreachable",
      },
      { status: 503 },
    );
  }
}
