"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { revalidateStorefront } from "@/lib/revalidate";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true; message: string } | { ok: false; error: string };

const target = z.object({
  id: z.string().uuid(),
  /** When the customer sent the text on screen. */
  submittedAt: z.string().min(10).max(40),
});
export type ReviewTarget = z.input<typeof target>;

const CHANGED: Result = {
  ok: false,
  error: "The customer just changed or removed this review. Refresh the page to see it now.",
};
const FAILED: Result = { ok: false, error: "Something went wrong. Please try again." };

async function refresh() {
  revalidatePath("/", "layout");
  return revalidateStorefront();
}

const later = (shopRefreshed: boolean) =>
  shopRefreshed ? "" : ". The website updates within the hour";

async function setStatus(
  input: ReviewTarget,
  status: "approved" | "hidden",
  done: string,
): Promise<Result> {
  await requireStaff(["owner", "manager"]);
  const parsed = target.safeParse(input);
  if (!parsed.success) return CHANGED;
  const supabase = await createClient();
  // Only the text that was on screen: the customer may have edited it in the meantime.
  const { data, error } = await supabase
    .from("product_reviews")
    .update({ status })
    .eq("id", parsed.data.id)
    .eq("submitted_at", parsed.data.submittedAt)
    .select("id");
  if (error) return FAILED;
  if (!data?.length) return CHANGED;
  return { ok: true, message: done + later(await refresh()) };
}

export async function approveReview(input: ReviewTarget) {
  return setStatus(input, "approved", "Review published on the product page");
}

export async function hideReview(input: ReviewTarget) {
  return setStatus(input, "hidden", "Review hidden");
}

export async function deleteReview(input: ReviewTarget): Promise<Result> {
  await requireStaff(["owner", "manager"]);
  const parsed = target.safeParse(input);
  if (!parsed.success) return CHANGED;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_reviews")
    .delete()
    .eq("id", parsed.data.id)
    .eq("submitted_at", parsed.data.submittedAt)
    .select("id");
  if (error) return FAILED;
  if (!data?.length) return CHANGED;
  return { ok: true, message: "Review deleted" + later(await refresh()) };
}
