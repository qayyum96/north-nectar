import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * The signed-in customer's CONFIRMED email (lower case), or null. For Server Actions only (it
 * reads cookies, so it must never run while rendering a cached page).
 *
 * The session cookie is set in the browser by the account pages (lib/supabase/browser.ts). The
 * token is verified with Supabase Auth (getUser), never just decoded, so a forged cookie fails.
 * Nothing is written back: refreshing the session is left to the browser client.
 */
export async function signedInCustomerEmail(): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const jar = await cookies();
  if (!jar.getAll().some((c) => c.name.startsWith("sb-"))) return null;
  const supabase = createServerClient(url, key, {
    cookies: { getAll: () => jar.getAll(), setAll: () => {} },
  });
  try {
    const { data, error } = await supabase.auth.getUser();
    const user = data.user;
    if (error || !user?.email || !user.email_confirmed_at) return null;
    return user.email.trim().toLowerCase();
  } catch {
    return null;
  }
}
