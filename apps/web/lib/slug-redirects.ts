import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { permanentRedirect, redirect } from "next/navigation";
import { supabaseService } from "@/lib/supabase/server";

let client: SupabaseClient | null = null;

/** Public (anon) client; null when the shop runs on seed data without Supabase. */
function db(): SupabaseClient | null {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (process.env.CATALOG_SOURCE !== "supabase" || !url || !key) return null;
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

/** The current address for a renamed or deleted product or category, or null. Never throws. */
export async function findSlugRedirect(
  kind: "product" | "category",
  slug: string,
): Promise<string | null> {
  const supabase = db();
  if (!supabase) return null;
  const { data } = await supabase
    .from("slug_redirects")
    .select("to_path")
    .eq("kind", kind)
    .eq("from_slug", slug)
    .maybeSingle();
  const to = (data as { to_path: string } | null)?.to_path;
  // Paths on this site only ("//host" or "/\host" would leave it).
  return to && /^\/(?![/\\])/.test(to) ? to : null;
}

/**
 * Called instead of notFound() when a product or category address is not live:
 * 1. An address that was renamed, or a product that was deleted, redirects permanently
 *    (public.slug_redirects, filled by database triggers) so search engines move to the new page.
 * 2. A product switched back to draft redirects temporarily to its category, and a category
 *    without live products to the shop, so the address keeps its ranking until it returns.
 * Returns normally only when the address never existed (the caller then shows "not found").
 */
export async function redirectMissing(kind: "product" | "category", slug: string): Promise<void> {
  if (!db()) return;
  const to = await findSlugRedirect(kind, slug);
  if (to) permanentRedirect(to);

  // Drafts are invisible to the public key, so this lookup uses the server-only key.
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  if (kind === "product") {
    const { data: draft } = await supabaseService()
      .from("products")
      .select("categories(slug)")
      .eq("slug", slug)
      .maybeSingle();
    if (draft) {
      // The joined category comes back as an object (typed by the client as a list).
      const joined = (
        draft as unknown as { categories: { slug: string } | { slug: string }[] | null }
      ).categories;
      const category = Array.isArray(joined) ? joined[0]?.slug : joined?.slug;
      redirect(category ? `/shop/${category}` : "/shop");
    }
  } else {
    const { data: cat } = await supabaseService()
      .from("categories")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (cat) redirect("/shop");
  }
}
