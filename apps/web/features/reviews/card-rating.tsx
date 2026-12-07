import { getRatings } from "@/lib/reviews";
import { Stars } from "./stars";

/** Average stars and number of reviews on a product card. Nothing until there is a review. */
export async function CardRating({ productId }: { productId: string }) {
  const rating = (await getRatings()).get(productId);
  if (!rating) return null;
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-[6px] text-[14px] leading-[21px] text-[#5e5a4e]">
      <Stars value={rating.average} size={14} />
      <span aria-hidden="true">
        <strong className="text-ink">{rating.average.toFixed(1)}</strong> ({rating.count})
      </span>
      <span className="sr-only">
        from {rating.count} {rating.count === 1 ? "review" : "reviews"}
      </span>
    </p>
  );
}
