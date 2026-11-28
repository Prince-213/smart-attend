export function getSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL in .env");
  }
  return url;
}

/**
 * Prefer the classic anon JWT (eyJ...) for @supabase/ssr reliability.
 * Falls back to the newer publishable key (sb_publishable_...).
 */
export function getSupabaseKey(): string {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!key) {
    throw new Error(
      "Missing Supabase key. Set NEXT_PUBLIC_SUPABASE_ANON_KEY (preferred) or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env",
    );
  }

  return key;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  );
}

export function getSupabaseKeyType(): "anon" | "publishable" | "missing" {
  if (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return "anon";
  if (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return "publishable";
  return "missing";
}
