import Link from "next/link";
import { LuArrowUpRight, LuStar } from "react-icons/lu";
import SectionHeader from "@/components/modules/main/sectionHeader";
import { ROUTES } from "@/utils/constants";
import type { ProductComment } from "@/types";

export type CustomerReview = Pick<ProductComment, "_id" | "body"> & {
  rating?: number | null;
  verifiedPurchase?: boolean;
  product: { _id?: string; title: string };
};

export default function CustomerReviews({ reviews }: { reviews: CustomerReview[] }) {

  return (
    <section className="home-container py-4 sm:py-6" aria-label="Customer reviews">
      <SectionHeader title="Customer Reviews" />
      <ul className="grid gap-3 md:grid-cols-3 md:gap-5">
        {reviews.map(({ _id, product, rating, body, verifiedPurchase }) => (
          <li
            data-home-item
            key={_id}
            className="flex min-w-0 flex-col gap-3 border-s-2 border-brand-600 bg-shop-surface p-4 sm:p-5 dark:border-brand-300 dark:bg-ink-900"
          >
            {typeof rating === "number" && rating >= 1 && rating <= 5 && (
              <p className="flex items-center gap-1.5 text-sm font-bold text-brand-700 dark:text-brand-300">
                <LuStar aria-hidden="true" className="size-4 fill-current" /> {rating} / 5
              </p>
            )}
            {verifiedPurchase && <span className="text-xs font-medium">Verified purchase</span>}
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
    </section>
  );
}
