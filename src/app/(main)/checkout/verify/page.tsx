import Link from "next/link";
import { IoCheckmarkCircle, IoCloseCircle, IoTimeOutline } from "react-icons/io5";
import connectToDB from "@/configs/db";
import * as orderService from "@/services/server/public/order";
import { getMe } from "@/utils/auth/authGuard";
import { ROUTES } from "@/utils/constants";
import { formatPrice, toPlain } from "@/utils/format";
import { firstParam } from "@/utils/searchParams";
import type { Metadata } from "next";
import type { IconType } from "react-icons";
import type { OrderSummary, PageProps, PaymentResultState, ServiceResult } from "@/types";

export const metadata: Metadata = {
  title: "Payment result | SET KIDS",
  robots: { index: false, follow: false },
};

const STATES: Record<PaymentResultState, { Icon: IconType; color: string; title: string; text: string }> = {
  paid: {
    Icon: IoCheckmarkCircle,
    color: "text-green-600 dark:text-green-400",
    title: "Payment successful",
    text: "Thank you! Your order has been placed.",
  },
  pending: {
    Icon: IoTimeOutline,
    color: "text-amber-500",
    title: "Payment is being checked",
    text: "We could not confirm the payment yet. Your order stays pending and will be updated automatically.",
  },
  failed: {
    Icon: IoCloseCircle,
    color: "text-danger-500",
    title: "Payment failed",
    text: "The payment was not completed. Any amount taken from your account is returned by the bank.",
  },
};

export default async function VerifyPaymentPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const authority = firstParam(params.Authority ?? params.authority, 200);
  const gatewayStatus = firstParam(params.Status, 10);

  await connectToDB();

  let order: OrderSummary | null = null;
  let errorMessage: string | null = null;

  if (!authority) {
    errorMessage = "Missing payment information.";
  } else {
    try {
      const result = (await orderService.verify(authority)) as ServiceResult<OrderSummary>;
      if (result.success && result.data) order = toPlain(result.data);
      else errorMessage = result.message ?? "Payment not found";
    } catch (error) {
      console.error("[checkout/verify]", error);
      errorMessage = "Something went wrong while checking your payment.";
    }
  }

  const user = order ? await getMe() : null;
  const isOwner = Boolean(user && order && String(order.user) === String(user._id));

  const stateKey: PaymentResultState =
    order?.paymentStatus === "paid"
      ? "paid"
      : order?.paymentStatus === "pending" && gatewayStatus !== "NOK"
        ? "pending"
        : "failed";

  const state = STATES[stateKey];
  const { Icon } = state;

  return (
    <div className="page-container">
      <div className="storefront-surface mx-auto max-w-xl text-center">
        <Icon className={`mx-auto mb-5 size-14 ${state.color}`} aria-hidden="true" />
        <h1 className="mb-2 text-3xl font-extrabold tracking-tight text-brand-900 dark:text-white">
          {errorMessage ? "Payment not found" : state.title}
        </h1>
        <p className="mb-6 text-gray-600 dark:text-gray-300">{errorMessage || state.text}</p>

        {isOwner && order && (
          <dl className="mx-auto mb-8 grid max-w-sm grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-2xl bg-brand-50 p-4 text-left text-sm dark:bg-white/5">
            <dt className="text-gray-600 dark:text-gray-400">Order</dt>
            <dd className="text-right font-mono break-all">#{String(order._id).slice(-6).toUpperCase()}</dd>
            <dt className="text-gray-600 dark:text-gray-400">Amount</dt>
            <dd className="text-right">{formatPrice(order.pricing?.total)}</dd>
            {order.payment?.refId && (
              <>
                <dt className="text-gray-600 dark:text-gray-400">Reference</dt>
                <dd className="text-right font-mono">{order.payment.refId}</dd>
              </>
            )}
          </dl>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          <Link href={ROUTES.dashboard.orders} className="btn btn-primary">
            My orders
          </Link>
          <Link href={ROUTES.products} className="btn btn-secondary">
            Continue shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
