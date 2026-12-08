"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { LuArrowUpRight, LuCheck, LuLoaderCircle, LuPlus, LuStar } from "react-icons/lu";
import AddToFavorite from "@/components/modules/main/addToFavorite";
import { useAddToCart } from "@/services/client/cart";
import { PLACEHOLDER_IMAGE, ROUTES } from "@/utils/constants";
import { formatPrice } from "@/utils/format";
import type { ProductCardData } from "@/types";

const IMAGE_SIZES = "(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw";
const ACTION =
  "flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-start text-xs font-bold transition-colors sm:text-sm";

export default function ProductCard({
  _id,
  name,
  img,
  hoverImg = null,
  availableSizes = [],
  price,
  originalPrice,
  score = 0,
  discount,
  variantsCount = 0,
  priceVaries = variantsCount > 1,
  defaultVariantId = null,
  inStock = true,
}: ProductCardData) {
  const href = ROUTES.product(_id);
  const { mutate: addToCart, isPending, signInHref } = useAddToCart();
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (!justAdded) return;
    const timer = setTimeout(() => setJustAdded(false), 1600);
    return () => clearTimeout(timer);
  }, [justAdded]);

  const hasDiscount = !priceVaries && variantsCount <= 1 && originalPrice !== null && originalPrice > price;

  const handleAdd = () => {
    if (isPending || !inStock) return;
    addToCart(
      { items: [{ productId: _id, variantId: defaultVariantId, quantity: 1 }] },
      {
        onSuccess: () => setJustAdded(true),
      }
    );
  };

  return (
    <article className="flex h-full min-w-0 flex-col bg-shop-surface dark:bg-ink-900">
      <div className="relative">
        <Link
          href={href}
          aria-label={name}
          className="group relative block aspect-[4/5] overflow-hidden bg-brand-50 focus-visible:-outline-offset-2 dark:bg-ink-800"
        >
          <Image
            fill
            src={img || PLACEHOLDER_IMAGE}
            alt=""
            sizes={IMAGE_SIZES}
            className={`object-contain p-2 dark:brightness-[0.86] ${inStock ? "" : "opacity-65"}`}
          />
          {hoverImg && inStock && (
            <Image
              fill
              src={hoverImg}
              alt=""
              sizes={IMAGE_SIZES}
              className="hidden bg-brand-50 object-contain p-2 opacity-0 motion-safe:transition-opacity [@media(hover:hover)]:block group-hover:opacity-100 dark:bg-ink-800 dark:brightness-[0.86]"
            />
          )}
        </Link>

        {discount && (
          <span className="pointer-events-none absolute start-2 top-0 z-10 flex flex-col items-center">
            <span aria-hidden="true" className="h-3 w-0.5 bg-brand-900 dark:bg-shop-cream" />
            <span className="flex min-w-14 flex-col items-center gap-1 bg-brand-700 px-2 pt-2 pb-2.5 text-xs leading-none font-bold text-shop-cream tabular-nums [clip-path:polygon(20%_0,80%_0,100%_20%,100%_100%,0_100%,0_20%)]">
              <span aria-hidden="true" className="size-1 rounded-full bg-shop-cream" />
              {discount.varies && <span className="text-[9px] font-medium">Up to</span>}
              <span>{discount.percent}% off</span>
            </span>
          </span>
        )}
        <div className="absolute end-2 top-2">
          <AddToFavorite productId={_id} compact />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-1 flex-col gap-2">
          <Link
            href={href}
            className="line-clamp-2 text-sm leading-snug font-bold text-shop-brown hover:underline sm:text-base dark:text-shop-cream"
          >
            {name}
          </Link>
          <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="relative bg-brand-100 py-1 ps-4 pe-2 text-sm font-bold text-brand-700 tabular-nums [clip-path:polygon(0_50%,0.6rem_0,100%_0,100%_100%,0.6rem_100%)] sm:text-base dark:bg-ink-700 dark:text-shop-cream">
                <span
                  aria-hidden="true"
                  className="absolute start-1.5 top-1/2 size-1 -translate-y-1/2 rounded-full bg-shop-surface dark:bg-ink-900"
                />
                {priceVaries ? "From " : ""}
                {formatPrice(price)}
              </span>
              {hasDiscount && (
                <del className="text-xs text-gray-600 tabular-nums dark:text-gray-400">
                  {formatPrice(originalPrice)}
                </del>
              )}
            </div>
            {score > 0 && (
              <span
                aria-label={`Rated ${score} out of 5`}
                className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-300"
              >
                <LuStar aria-hidden="true" className="size-3.5 fill-brand-300 text-brand-700 dark:text-brand-300" />
                {score}
              </span>
            )}
          </div>
        </div>

        {availableSizes.length > 0 && (
          <p className="text-xs leading-relaxed text-gray-700 dark:text-gray-300">
            <span className="font-semibold">Sizes:</span> {availableSizes.slice(0, 3).join(" · ")}
            {availableSizes.length > 3 && ` · +${availableSizes.length - 3}`}
          </p>
        )}

        {!inStock ? (
          <p className={`${ACTION} bg-gray-100 text-gray-700 dark:bg-ink-800 dark:text-gray-300`}>Sold out</p>
        ) : signInHref ? (
          <Link href={signInHref} className={`${ACTION} bg-brand-700 text-white hover:bg-brand-800`}>
            Sign in to add
          </Link>
        ) : variantsCount > 1 ? (
          <Link
            href={href}
            aria-label={`Choose options for ${name}`}
            className={`${ACTION} border border-brand-300 bg-transparent text-shop-brown hover:border-brand-700 dark:border-brand-700 dark:text-shop-cream dark:hover:border-shop-cream`}
          >
            Choose options <LuArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleAdd}
            disabled={isPending}
            className={`${ACTION} text-white disabled:opacity-70 ${justAdded ? "bg-success-800" : "bg-brand-700 hover:bg-brand-800"}`}
          >
            <span aria-live="polite">
              {justAdded ? "Added" : isPending ? "Adding…" : "Add to bag"}
              <span className="sr-only"> {name}</span>
            </span>
            {isPending ? (
              <LuLoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
            ) : justAdded ? (
              <LuCheck aria-hidden="true" className="size-4 shrink-0" />
            ) : (
              <LuPlus aria-hidden="true" className="size-4 shrink-0" />
            )}
          </button>
        )}
      </div>
    </article>
  );
}
