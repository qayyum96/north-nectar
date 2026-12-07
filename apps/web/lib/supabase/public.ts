import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Supabase client with the PUBLIC key, for published content on cached pages (blog, reviews). Row
 * level security only returns what visitors may see, and unlike the secret key it is also there
 * while the site is being built. Null when the shop runs on seed data without Supabase.
 */
export function publicSupabase(): SupabaseClient | null {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (process.env.CATALOG_SOURCE !== "supabase" || !url || !key) return null;
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
