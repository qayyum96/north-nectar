import type { ReactNode } from "react";
import { AdminShell } from "@/components/shell/admin-shell";
import { initials, requireStaff } from "@/lib/auth";
import { navFor } from "@/lib/nav";
import { loadNotifications } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

// Admin pages always show live data.
export const dynamic = "force-dynamic";

/** Every admin page: staff only, with the sidebar, counts and notifications. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();

  // Started together with the staff check rather than after it (the database is far from the
  // server, so each step that waits for the previous one adds a noticeable delay). Row level
  // security returns nothing to anyone who isn't staff, and requireStaff redirects them anyway.
  const loading = loadNotifications(supabase);
  const staff = await requireStaff();
  const { counts, notifications } = await loading;

  return (
    <AdminShell
      nav={navFor(staff.role)}
      live={{ counts, notifications }}
      staff={{
        name: staff.name,
        email: staff.email,
        role: staff.role,
        initials: initials(staff.name),
      }}
      storefrontUrl={process.env.NEXT_PUBLIC_STOREFRONT_URL ?? "https://northnectar.com"}
    >
      {children}
    </AdminShell>
  );
}
