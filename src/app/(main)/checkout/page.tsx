import { shoppingLoginHref } from "@/utils/shoppingLogin";
import { redirect } from "next/navigation";
import Breadcrumb from "@/components/modules/main/breadcrumb";
import CartTable from "@/components/template/main/cart/cartTable";
import connectToDB from "@/configs/db";
import * as cartService from "@/services/server/user/cart";
import { sandboxRialsPerDemoDollar } from "@/services/server/shared/zarinpal";
import { getMe } from "@/utils/auth/authGuard";
import { toPlain } from "@/utils/format";
import type { Metadata } from "next";
import type { CartView, SavedAddress, SessionUser } from "@/types";

export const metadata: Metadata = {
  title: "Checkout | SET KIDS",
  description: "Review the items in your cart and check out.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  await connectToDB();

  const user = (await getMe()) as SessionUser | null;
  if (!user) redirect(shoppingLoginHref("/checkout"));

  const cart = (await cartService.getUserCart(user._id)) as CartView;

  const addresses: SavedAddress[] = (user.addresses ?? []).map(({ name, postalCode, address, state, city }) => ({
    name,
    postalCode,
    address,
    state,
    city,
  }));

  return (
    <div className="page-container">
      <Breadcrumb route="cart" title="Checkout" />
      <div className="flex w-full flex-col items-start gap-8 lg:flex-row">
        <CartTable
          checkoutMode
          initialCart={toPlain(cart)}
          addresses={toPlain(addresses)}
          defaultPhone={user.phone ?? ""}
          walletBalance={Number(user.wallet?.balance ?? 0)}
          sandboxRialsPerDemoDollar={sandboxRialsPerDemoDollar}
        />
      </div>
    </div>
  );
}
