"use client";

import Link from "next/link";
import { LuShoppingBag } from "react-icons/lu";
import { countCartItems, useCart } from "@/services/client/cart";
import { ROUTES } from "@/utils/constants";

export default function CartCount({ isLoggedIn = false }: { isLoggedIn?: boolean }) {
  const { data } = useCart({ enabled: isLoggedIn, silent: true });
  const count = isLoggedIn ? countCartItems(data?.data) : 0;

  return (
    <Link
      href={ROUTES.cart}
      className="relative flex size-10 items-center justify-center rounded-full hover:bg-brand-100 dark:hover:bg-white/10"
      aria-label={`Cart (${count} items)`}
    >
      <LuShoppingBag aria-hidden="true" className="size-5" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] leading-none text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
