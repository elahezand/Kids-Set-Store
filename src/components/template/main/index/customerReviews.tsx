import Link from "next/link";
import { LuArrowUpRight, LuStar } from "react-icons/lu";
import SectionHeader from "@/components/modules/main/sectionHeader";
import { ROUTES } from "@/utils/constants";
import type { ProductComment } from "@/types";

export type CustomerReview = Pick<ProductComment, "_id" | "body"> & {
  rating: number;
  product: { _id?: string; title: string };
};

const SAMPLE_REVIEWS: CustomerReview[] = [
  {
    _id: "sample-1",
    rating: 5,
    body: "The fabric feels soft and the cuffs stay in place while my little one plays.",
    product: { title: "Cotton hoodie" },
  },
  {
    _id: "sample-2",
    rating: 4,
    body: "Easy to put on, with enough room for a thin layer underneath.",
    product: { title: "Everyday overalls" },
  },
  {
    _id: "sample-3",
    rating: 5,
    body: "The straps are easy to fasten and the shoes feel light.",
    product: { title: "First-step sneakers" },
  },
];

export default function CustomerReviews({
  reviews,
  unavailable = false,
}: {
  reviews: CustomerReview[];
  unavailable?: boolean;
}) {
  const isSample = process.env.NODE_ENV === "development" && reviews.length === 0;
  const visibleReviews = isSample ? SAMPLE_REVIEWS : reviews;

  return (
    <section className="home-container py-4 sm:py-6" aria-label="Customer reviews">
      {visibleReviews.length ? (
        <SectionHeader title="Customer Reviews" eyebrow={isSample ? "Sample reviews" : "Verified purchases"} />
      ) : (
        <h2 className="text-center text-xl font-bold text-shop-brown dark:text-shop-cream">Customer Reviews</h2>
      )}
      {visibleReviews.length ? (
        <ul className="grid gap-3 md:grid-cols-3 md:gap-5">
          {visibleReviews.map(({ _id, product, rating, body }) => (
            <li
              data-home-item
              key={_id}
              className="flex min-w-0 flex-col gap-3 border-s-2 border-brand-600 bg-shop-surface p-4 sm:p-5 dark:border-brand-300 dark:bg-ink-900"
            >
              <p className="flex items-center gap-1.5 text-sm font-bold text-brand-700 dark:text-brand-300">
                <LuStar aria-hidden="true" className="size-4 fill-current" /> {rating} / 5
              </p>
              <blockquote className="line-clamp-4 break-words text-sm leading-6 text-gray-700 dark:text-gray-300">
                {body}
              </blockquote>
              {product._id ? (
                <Link
                  href={ROUTES.product(product._id) + "#comments"}
                  className="mt-auto flex items-center justify-between gap-2 pt-2 text-sm font-bold text-shop-brown hover:underline dark:text-shop-cream"
                >
                  <span className="min-w-0 break-words">{product.title}</span>
                  <LuArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                </Link>
              ) : (
                <span className="mt-auto pt-2 text-sm font-bold text-shop-brown dark:text-shop-cream">
                  {product.title}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mx-auto max-w-[42ch] px-4 py-4 text-center text-sm text-gray-700 dark:text-gray-300">
          {unavailable ? "Reviews are temporarily unavailable." : "No verified customer reviews yet."}
        </p>
      )}
    </section>
  );
}
