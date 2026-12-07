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

const PAGE = 1000;

/**
 * Rating per product id, for product cards: read once per page, however many cards it has. Products
 * without reviews are left out. Empty (never throws) if the database can't be reached.
 */
export const getRatings = cache(async (): Promise<Map<string, ReviewSummary>> => {
  const supabase = publicSupabase();
  const byProduct = new Map<string, { rating: number }[]>();
  // The database returns at most 1000 rows at a time.
  for (let from = 0; supabase; from += PAGE) {
    const { data, error } = await supabase
      .from("product_reviews")
      .select("product_id, rating")
      .eq("status", "approved")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      console.error("[reviews] ratings query failed:", error.message);
      return new Map();
    }
    for (const row of data as Pick<ReviewRow, "product_id" | "rating">[])
      byProduct.set(row.product_id, [...(byProduct.get(row.product_id) ?? []), row]);
    if (data.length < PAGE) break;
  }
  return new Map([...byProduct].map(([id, rows]) => [id, summarise(rows)]));
});

export function summarise(reviews: { rating: number }[]): ReviewSummary {
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return {
    count: reviews.length,
    average: reviews.length ? Math.round((total / reviews.length) * 10) / 10 : 0,
  };
}

export const reviewCount = (n: number) => `${n} ${n === 1 ? "review" : "reviews"}`;
