import { shoppingLoginHref } from "@/utils/shoppingLogin";
import { redirect } from "next/navigation";
import Breadcrumb from "@/components/modules/main/breadcrumb";
import CartTable from "@/components/template/main/cart/cartTable";
import connectToDB from "@/configs/db";
import * as cartService from "@/services/server/user/cart";
import { getMe } from "@/utils/auth/authGuard";
import { ROUTES } from "@/utils/constants";
import { toPlain } from "@/utils/format";
import type { Metadata } from "next";
import type { CartView, SessionUser } from "@/types";

export const metadata: Metadata = {
  title: "Shopping Cart | SET KIDS",
  description: "Review the items in your cart and check out.",
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  await connectToDB();

  const user = (await getMe()) as SessionUser | null;
  if (!user) redirect(shoppingLoginHref(ROUTES.cart));

  const cart = (await cartService.getUserCart(user._id)) as CartView;

  return (
    <div className="page-container">
      <Breadcrumb route="cart" title="Cart" />
      <div className="flex w-full flex-col items-start gap-8 lg:flex-row">
        <CartTable initialCart={toPlain(cart)} />
      </div>
    </div>
  );
}
