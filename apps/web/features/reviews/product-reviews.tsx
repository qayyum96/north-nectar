import Link from "next/link";
import { type Review, reviewCount, type ReviewSummary } from "@/lib/reviews";
import { ReviewList } from "./review-list";
import { Stars } from "./stars";

/** Customer reviews on the product page, with how to write one. */
export function ProductReviews({
  productName,
  reviews,
  summary,
}: {
  productName: string;
  reviews: Review[];
  summary: ReviewSummary;
}) {
  return (
    <section
      id="reviews"
      aria-labelledby="product-reviews-title"
      className="scroll-mt-28 px-4 pt-2 pb-10 md:px-8 md:pb-[72px]"
    >
      <div className="mx-auto flex max-w-[1320px] flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex flex-col gap-3">
            <h2
              id="product-reviews-title"
              className="m-0 font-display text-[30px] leading-[1.05] font-bold text-[#0f2a1a] uppercase md:text-[40px]"
            >
              Customer reviews
            </h2>
            {summary.count > 0 ? (
              <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[16px] text-[#4d4a40]">
                <strong className="text-[22px] leading-none text-ink">
                  {summary.average.toFixed(1)}
                </strong>
                <Stars value={summary.average} size={20} />
                {reviewCount(summary.count)}
              </p>
            ) : (
              <p className="m-0 text-[16px] leading-[1.6] text-[#4d4a40]">
                No reviews yet. Bought {productName}? Be the first to share what you think.
              </p>
            )}
          </div>
          <p className="m-0 max-w-[420px] text-[15px] leading-[1.6] text-[#4d4a40]">
            Reviews come only from customers who received their order.{" "}
            <Link
              href="/account/orders"
              prefetch={false}
              className="font-bold text-forest-600 underline"
            >
              Open your order to write one
            </Link>
          </p>
        </div>
        {reviews.length > 0 ? (
          <ReviewList>
            {reviews.map((r) => (
              <li
                key={r.id}
                className="flex min-w-0 flex-col gap-3 rounded-[18px] border border-[#e8dfcc] bg-white p-[22px]"
              >
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <Stars value={r.rating} />
                  <time dateTime={r.date} className="text-[14px] text-[#6a665a]">
                    {r.dateLabel}
                  </time>
                </span>
                <p className="m-0 text-[16px] leading-[1.65] break-words text-[#3d3a32]">
                  {r.body}
                </p>
                <p className="m-0 mt-auto text-[15px] text-[#5e5a4e]">
                  <strong className="text-ink">{r.name}</strong>
                  {r.city ? `, ${r.city}` : ""} · Verified buyer
                </p>
              </li>
            ))}
          </ReviewList>
        ) : null}
      </div>
    </section>
  );
}
