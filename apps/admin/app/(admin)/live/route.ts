import { getCurrentStaff } from "@/lib/auth";
import { loadNotifications } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });

/**
 * Current counts and notifications for the open admin page (components/shell/live-updates.tsx), and
 * the staff member's own short-lived access token, which the page needs to listen for changes. The
 * proxy has already renewed the session if needed, so the "keep me signed in" choice is respected.
 */
export async function GET() {
  const supabase = await createClient();
  const loading = loadNotifications(supabase);
  const staff = await getCurrentStaff();
  if (!staff) return reply({ error: "signed-out" }, 401);
  const [{ failed, counts, notifications }, { data }] = await Promise.all([
    loading,
    supabase.auth.getSession(),
  ]);
  if (failed) return reply({ error: "unavailable" }, 503);
  return reply({
    counts,
    notifications,
    token: data.session?.access_token ?? null,
    expiresAt: data.session?.expires_at ?? 0,
  });
}
