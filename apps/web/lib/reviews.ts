import "server-only";
import { cache } from "react";
import { publicSupabase } from "@/lib/supabase/public";

/** An approved review, written by a customer whose order was delivered (table product_reviews). */
export interface Review {
  id: string;
  productId: string;
  name: string;
  city: string | null;
  rating: number;
  body: string;
  /** ISO time the customer sent it. */
  date: string;
  /** "7 Dec 2026" */
  dateLabel: string;
}

export interface ReviewSummary {
  count: number;
  /** One decimal, e.g. 4.7. 0 when there are no reviews. */
  average: number;
}

interface ReviewRow {
  id: string;
  product_id: string;
  author_name: string;
  city: string | null;
  rating: number;
  body: string;
  submitted_at: string;
}

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));

/** Every approved review, newest first. Empty (never throws) if the database can't be reached. */
export const getReviews = cache(async (productId?: string): Promise<Review[]> => {
  const supabase = publicSupabase();
  if (!supabase) return [];
  let query = supabase
    .from("product_reviews")
    .select("id, product_id, author_name, city, rating, body, submitted_at")
    .eq("status", "approved")
    .order("submitted_at", { ascending: false })
    .limit(1000);
  if (productId) query = query.eq("product_id", productId);
  const { data, error } = await query;
  if (error) {
    console.error("[reviews] query failed:", error.message);
    return [];
  }
  return (data as ReviewRow[]).map((r) => ({
    id: r.id,
    productId: r.product_id,
    name: r.author_name,
    city: r.city,
    rating: r.rating,
    body: r.body,
    date: r.submitted_at,
    dateLabel: dateLabel(r.submitted_at),
  }));
});

export function summarise(reviews: Review[]): ReviewSummary {
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return {
    count: reviews.length,
    average: reviews.length ? Math.round((total / reviews.length) * 10) / 10 : 0,
  };
}

export const reviewCount = (n: number) => `${n} ${n === 1 ? "review" : "reviews"}`;
