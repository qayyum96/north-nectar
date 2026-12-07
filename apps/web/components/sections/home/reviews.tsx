import type { Product } from "@northnectar/types";
import Image from "next/image";
import Link from "next/link";
import { homeContent } from "@/content/home";
import { Stars } from "@/features/reviews/stars";
import { type Review, reviewCount, type ReviewSummary } from "@/lib/reviews";
import { productPath } from "@/lib/routes";
import { HomeHeading } from "./heading";

/** Recent approved reviews from customers, with the average of all of them. */
export function Reviews({
  items,
  rating,
}: {
  items: { review: Review; product: Product }[];
  rating: ReviewSummary;
}) {
  const { eyebrow, title } = homeContent.reviews;
  return (
    <section aria-labelledby="reviews-title" className="px-4 py-14 md:px-8 md:py-24">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-9">
        <HomeHeading
          id="reviews-title"
          eyebrow={eyebrow}
          title={title}
          action={
            <span className="inline-flex items-center gap-2 text-[16px] text-[#4d4a40]">
              <Stars value={rating.average} size={20} />
              <strong className="text-ink">{rating.average.toFixed(1)}</strong>
              from {reviewCount(rating.count)}
            </span>
          }
        />
        <ul
          data-rv="rise"
          className="m-0 grid [scroll-snap-type:x_mandatory] [scrollbar-width:none] list-none auto-cols-[86%] grid-flow-col gap-5 overflow-x-auto p-0 pb-1 md:auto-cols-auto md:grid-flow-row md:grid-cols-3"
        >
          {items.map(({ review, product }) => {
            const image = product.images[0];
            return (
              <li key={review.id} className="min-w-0 snap-start">
                <figure className="m-0 flex h-full flex-col gap-[14px] rounded-[18px] border border-[#e8dfcc] bg-white p-7">
                  <Stars value={review.rating} />
                  <blockquote className="m-0 text-[16px] leading-[1.65] text-[#3d3a32]">
                    <p className="m-0 line-clamp-6 break-words">{review.body}</p>
                  </blockquote>
                  <figcaption className="mt-auto flex items-center justify-between gap-3 border-t border-[#ece3d0] pt-[14px]">
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-[15px] leading-[23px] font-bold">
                        {review.name}
                      </span>
                      <span className="text-[14px] leading-[21px] text-[#5e5a4e]">
                        {review.city ? `${review.city} · ` : ""}Verified buyer
                      </span>
                    </span>
                    <Link
                      href={`${productPath(product.slug)}#reviews`}
                      prefetch={false}
                      aria-label={`Reviews of ${product.name}`}
                      className="relative size-[54px] flex-none overflow-hidden rounded-[10px] border border-[#f0e9da] bg-white"
                    >
                      {image ? (
                        <Image
                          src={image.src}
                          alt=""
                          fill
                          sizes="52px"
                          className="object-contain"
                        />
                      ) : null}
                    </Link>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
