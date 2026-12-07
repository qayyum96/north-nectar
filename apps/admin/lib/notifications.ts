import "server-only";
import { CONTACT_SUBJECTS } from "@northnectar/types";
import type { createClient } from "@/lib/supabase/server";
import { shortWhen } from "@/lib/time";

export interface LiveNotification {
  id: string;
  kind: "order" | "message" | "review";
  title: string;
  detail: string;
  href: string;
  /** "3:02 pm", "Yesterday" or "18 Nov". */
  time: string;
  /** When it arrived (ISO). */
  at: string;
}

/** Sidebar counts and the bell: orders to confirm, unread messages and reviews to approve. */
export interface LiveData {
  counts: { orders: number; messages: number; reviews: number };
  notifications: LiveNotification[];
}

interface PendingReview {
  id: string;
  author_name: string;
  rating: number;
  submitted_at: string;
  products: { name: string } | null;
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
    // Owners and managers only: row level security returns nothing to other staff.
    supabase
      .from("product_reviews")
      .select("id, author_name, rating, submitted_at, products (name)", { count: "exact" })
      .eq("status", "pending")
      .order("submitted_at", { ascending: false })
      .limit(5)
      .returns<PendingReview[]>(),
  ]);
  const [orders, messages, reviews] = results;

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
    ...(reviews.data ?? []).map((r) => ({
      id: `review-${r.id}`,
      kind: "review" as const,
      title: `Review from ${r.author_name}`,
      detail: `${r.rating} out of 5 · ${r.products?.name ?? "Product"}`,
      href: "/reviews",
      time: shortWhen(r.submitted_at),
      at: r.submitted_at,
    })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return {
    counts: {
      orders: orders.count ?? 0,
      messages: messages.count ?? 0,
      reviews: reviews.count ?? 0,
    },
    notifications,
    failed: results.some((r) => r.error),
  };
}
