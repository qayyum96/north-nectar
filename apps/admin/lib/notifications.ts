import "server-only";
import { CONTACT_SUBJECTS } from "@northnectar/types";
import type { createClient } from "@/lib/supabase/server";
import { shortWhen } from "@/lib/time";

export interface LiveNotification {
  id: string;
  kind: "order" | "message";
  title: string;
  detail: string;
  href: string;
  /** "3:02 pm", "Yesterday" or "18 Nov". */
  time: string;
  /** When it arrived (ISO). */
  at: string;
}

/** Sidebar counts and the bell: orders to confirm and unread messages. */
export interface LiveData {
  counts: { orders: number; messages: number };
  notifications: LiveNotification[];
}

/** `failed` is true when any of it could not be read (the figures are then incomplete). */
export async function loadNotifications(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<LiveData & { failed: boolean }> {
  const results = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, total, created_at, shipping_address", { count: "exact" })
      .eq("fulfilment_status", "pending")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("contact_messages")
      .select("id, name, subject, created_at", { count: "exact" })
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);
  const [orders, messages] = results;

  const notifications: LiveNotification[] = [
    ...(orders.data ?? []).map((o) => ({
      id: `order-${o.id}`,
      kind: "order" as const,
      title: `New order #${o.number}`,
      detail: `${(o.shipping_address as { fullName?: string })?.fullName ?? "Customer"} · Rs ${Number(o.total).toLocaleString("en-US")}`,
      href: `/orders/${o.number}`,
      time: shortWhen(o.created_at),
      at: o.created_at as string,
    })),
    ...(messages.data ?? []).map((m) => ({
      id: `message-${m.id}`,
      kind: "message" as const,
      title: `Message from ${m.name}`,
      detail: CONTACT_SUBJECTS.find((c) => c.value === m.subject)?.label ?? m.subject,
      href: `/messages?id=${m.id}`,
      time: shortWhen(m.created_at),
      at: m.created_at as string,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return {
    counts: { orders: orders.count ?? 0, messages: messages.count ?? 0 },
    notifications,
    failed: results.some((r) => r.error),
  };
}
