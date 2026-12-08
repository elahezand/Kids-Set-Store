"use client";

import { useState } from "react";
import Link from "next/link";
import { FiMinus, FiPlus } from "react-icons/fi";
import { toast } from "sonner";
import { useAddToCart } from "@/services/client/cart";
import { formatPrice } from "@/utils/format";

const MIN_QTY = 1;

interface AddToBasketProps {
  productId: string;
  variantId?: string | null;
  maxQty?: number;
  unitPrice?: number;
  initialQuantity?: number;
  disabled?: boolean;
}

export default function AddToBasket({
  productId,
  variantId = null,
  maxQty,
  unitPrice,
  initialQuantity = MIN_QTY,
  disabled = false,
}: AddToBasketProps) {
  const limit = maxQty && maxQty > 0 ? maxQty : Infinity;
  const [count, setCount] = useState(() =>
    Number.isSafeInteger(initialQuantity) ? Math.min(limit, Math.max(MIN_QTY, initialQuantity)) : MIN_QTY
  );
  const { mutate: addToCart, isPending, signInHref, reset } = useAddToCart();

  const handleAdd = () => {
    if (disabled || isPending) return;
    if (!productId) {
      toast.error("Product is missing");
      return;
    }
    addToCart({ items: [{ productId, variantId, quantity: count }] });
  };

  const stepperBtn =
    "flex h-full w-10 items-center justify-center text-brand-600 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 dark:text-brand-200 dark:hover:bg-ink-700";

  const purchaseAction = signInHref && !disabled ? (
    <Link href={signInHref} className="btn btn-primary h-12 flex-1">Sign in to add</Link>
  ) : (
    <button type="button" onClick={handleAdd} disabled={disabled || isPending} className="btn btn-primary h-12 flex-1">
      {disabled ? "Out of stock" : isPending ? "Adding…" : "Add to bag"}
    </button>
  );
  const showMobileBar = unitPrice !== undefined && !disabled;

  return (
    <div className="flex w-full items-stretch gap-3">
      <div
        className={`flex h-12 items-center overflow-hidden rounded-xl border border-brand-200 dark:border-white/15 dark:bg-ink-800 ${
          disabled ? "opacity-50" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => {
            reset();
            setCount((c) => Math.max(MIN_QTY, c - 1));
          }}
          disabled={disabled || isPending || count <= MIN_QTY}
          aria-label="Decrease quantity"
          className={stepperBtn}
        >
          <FiMinus />
        </button>

        <output aria-live="polite" className="w-10 select-none text-center font-semibold">
          {count}
        </output>

        <button
          type="button"
          onClick={() => {
            reset();
            setCount((c) => Math.min(limit, c + 1));
          }}
          disabled={disabled || isPending || count >= limit}
          aria-label="Increase quantity"
          className={stepperBtn}
        >
          <FiPlus />
        </button>
      </div>

      <div className={showMobileBar ? "mobile-purchase-bar md:static md:flex md:flex-1 md:border-0 md:bg-transparent md:p-0 md:shadow-none dark:md:bg-transparent" : "flex flex-1"}>
        {showMobileBar && <span className="shrink-0 font-semibold md:hidden">{formatPrice(unitPrice * count)}</span>}
        {purchaseAction}
      </div>
    </div>
  );
}
