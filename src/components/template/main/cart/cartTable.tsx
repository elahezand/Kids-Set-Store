"use client";

import SectionHeader from "@/components/modules/main/sectionHeader";
import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { LuArrowRight, LuCreditCard, LuMinus, LuPlus, LuTrash2 } from "react-icons/lu";
import { TbShoppingCartX } from "react-icons/tb";
import {
  CART_SKIP_MESSAGES,
  cartItemId,
  getPayable,
  useCart,
  useCheckout,
  newIdempotencyKey,
  useRemoveCartItem,
  useUpdateCart,
  useSetCartQuantity,
} from "@/services/client/cart";
import { PLACEHOLDER_IMAGE, ROUTES } from "@/utils/constants";
import { normalizeImageSrc } from "@/utils/normalizeImageSrc";
import { formatPrice } from "@/utils/format";
import { checkoutFormSchema } from "@/validators/order";
import type { CartItem, CartView, CheckoutFormValues, SavedAddress, OnlineShippingAddress } from "@/types";

const SHIPPING_FIELDS: Array<{
  name: keyof OnlineShippingAddress;
  label: string;
  autoComplete: string;
  inputMode?: "numeric";
}> = [
  { name: "fullName", label: "Full name", autoComplete: "name" },
  { name: "phone", label: "Phone number", autoComplete: "tel", inputMode: "numeric" },
  { name: "city", label: "City", autoComplete: "address-level2" },
  { name: "address", label: "Address", autoComplete: "street-address" },
  { name: "postalCode", label: "Postal code (optional)", autoComplete: "postal-code" },
];

const variantLabel = (item: CartItem) =>
  Object.entries(item.variantSnapshot?.attributes ?? {})
    .map(([key, value]) => `${key}: ${value}`)
    .join(" · ");

interface CartTableProps {
  initialCart: CartView | null;
  checkoutMode?: boolean;
  addresses?: SavedAddress[];
  defaultPhone?: string;
  walletBalance?: number;
  sandboxRialsPerDemoDollar?: number;
}

const CartTable = ({
  initialCart,
  checkoutMode = false,
  addresses = [],
  defaultPhone = "",
  walletBalance = 0,
  sandboxRialsPerDemoDollar = 0,
}: CartTableProps) => {
  const [discount, setDiscount] = useState("");
  const attempt = useRef<{ signature: string; key: string } | null>(null);

  const { data: cartResponse, isLoading } = useCart({ initialCart });
  const updateCart = useUpdateCart();
  const removeItem = useRemoveCartItem();
  const checkout = useCheckout();
  const setQuantity = useSetCartQuantity();
  const cartBusy = updateCart.isPending || removeItem.isPending || setQuantity.isPending;

  const cart = cartResponse?.data;
  const items = cart?.items ?? [];
  const pricing = cart?.pricing;
  const first = addresses[0];

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    watch,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      fullName: first?.name ?? "",
      phone: defaultPhone,
      city: first?.city ?? "",
      address: first?.address ?? "",
      postalCode: first?.postalCode ?? "",
      useWallet: false,
    },
  });

  const { walletToUse, payable } = getPayable(pricing, walletBalance, Boolean(watch("useWallet")));

  const changeQuantity = (item: CartItem, quantity: number) => {
    if (quantity < 1 || cartBusy || checkout.isPending) return;
    setQuantity.mutate({ itemId: cartItemId(item), quantity });
  };

  const applyDiscount = () => {
    const code = discount.trim();
    if (!code) return toast.error("Enter a discount code");
    if (!updateCart.isPending) {
      updateCart.mutate({ code }, { onSuccess: () => setDiscount("") });
    }
  };

  const onSubmit = ({ useWallet, ...shippingAddress }: CheckoutFormValues) => {
    if (!items.length) return toast.error("Your cart is empty");
    if (!cart?.cartId || !pricing || cartBusy || checkout.isPending) return;
    const quote = {
      cartId: cart.cartId,
      cartRevision: cart.cartRevision,
      expectedTotal: pricing.total,
      expectedWalletCents: Math.round(walletToUse * 100),
    };
    const signature = JSON.stringify({ shippingAddress, useWallet, ...quote });
    if (attempt.current?.signature !== signature) {
      attempt.current = { signature, key: newIdempotencyKey() };
    }
    checkout.mutate({
      ...quote,
      shippingAddress,
      paymentMethod: "online",
      useWallet: Boolean(useWallet),
      idempotencyKey: attempt.current.key,
    });
  };

  const busy = cartBusy || checkout.isPending;
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);

  if (isLoading)
    return (
      <p role="status" className="w-full py-16 text-center">
        Loading cart…
      </p>
    );

  return (
    <div className="w-full">
      <SectionHeader
        as="h1"
        title={checkoutMode ? "Checkout" : "Your bag"}
        eyebrow={itemCount + (itemCount === 1 ? " item" : " items")}
        href={checkoutMode ? ROUTES.cart : ROUTES.products}
        linkLabel={checkoutMode ? "Back to bag" : "Continue shopping"}
      />

      {(Boolean(cart?.removedItems?.length) || cart?.couponRemoved) && (
        <div
          role="status"
          className="mb-5 rounded-2xl bg-warning-50 p-4 text-sm text-warning-900 dark:bg-warning-900/30 dark:text-warning-100"
        >
          {cart?.removedItems?.map((removed, index) => (
            <p key={index}>An item {CART_SKIP_MESSAGES[removed.reason] ?? "was unavailable"} and was removed.</p>
          ))}
          {cart?.couponRemoved && <p>Discount removed: {cart.couponRemoved}.</p>}
        </div>
      )}

      {items.length === 0 ? (
        <div className="storefront-surface py-14 text-center">
          <TbShoppingCartX aria-hidden="true" className="mx-auto mb-4 size-12 text-brand-500" />
          <h2 className="mb-5 text-2xl font-bold">Your bag is empty</h2>
          <Link href={ROUTES.products} className="btn btn-primary">
            Shop all
          </Link>
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] lg:gap-8">
          {checkoutMode ? (
            <div className="storefront-surface">
              <h2 className="mb-5 text-2xl font-bold">Delivery details</h2>
              <form
                id="checkout-details"
                onSubmit={handleSubmit(onSubmit)}
                className="grid gap-5 sm:grid-cols-2"
                noValidate
              >
                {addresses.length > 1 && (
                  <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                    Saved addresses
                    <select
                      className="input w-full"
                      defaultValue="0"
                      onChange={(event) => {
                        const picked = addresses[Number(event.target.value)];
                        if (picked)
                          reset({
                            ...getValues(),
                            fullName: picked.name,
                            city: picked.city,
                            address: picked.address,
                            postalCode: picked.postalCode,
                          });
                      }}
                    >
                      {addresses.map((address, index) => (
                        <option key={index} value={index}>
                          {address.name} - {address.city}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {SHIPPING_FIELDS.map(({ name, label, ...rest }) => (
                  <label
                    key={name}
                    className={
                      name === "address"
                        ? "grid gap-2 text-sm font-medium sm:col-span-2"
                        : "grid gap-2 text-sm font-medium"
                    }
                  >
                    {label}
                    <input
                      {...register(name)}
                      {...rest}
                      className={`input w-full ${errors[name] ? "input-error" : ""}`}
                      aria-invalid={Boolean(errors[name])}
                      aria-describedby={errors[name] ? name + "-error" : undefined}
                    />
                    {errors[name] && (
                      <span id={name + "-error"} className="text-xs text-danger-600 dark:text-danger-300">
                        {errors[name]?.message}
                      </span>
                    )}
                  </label>
                ))}
                <div className="border-t border-brand-100 pt-4 sm:col-span-2 dark:border-white/10">
                  <h3 className="flex items-center gap-2 font-bold">
                    <LuCreditCard aria-hidden="true" size={19} /> Payment
                  </h3>
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    {payable > 0 ? "Online payment through ZarinPal" : "No gateway payment needed"}
                  </p>
                  {walletBalance > 0 && (
                    <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl bg-brand-50 p-3 text-sm dark:bg-white/5">
                      <input type="checkbox" className="checkbox" {...register("useWallet")} />
                      Use wallet balance ({formatPrice(walletBalance)})
                    </label>
                  )}
                </div>
              </form>
            </div>
          ) : (
            <ul className="storefront-surface divide-y divide-brand-900/5 dark:divide-white/10">
              {items.map((item) => {
                const title = item.productId?.title ?? "Product";
                const href = ROUTES.product(String(item.productId?._id ?? item.productId));
                const price = item.finalPrice ?? item.price;
                const currentId = cartItemId(item);
                return (
                  <li
                    key={currentId}
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 py-4 sm:gap-5 sm:py-5"
                  >
                    <Link href={href} tabIndex={-1} aria-hidden="true">
                      <Image
                        src={normalizeImageSrc(item.productId?.images?.[0] || PLACEHOLDER_IMAGE)}
                        alt=""
                        width={100}
                        height={120}
                        className="h-24 w-20 rounded-xl bg-brand-50 object-cover sm:h-[120px] sm:w-[100px]"
                      />
                    </Link>
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link className="font-semibold hover:text-brand-600 dark:hover:text-brand-200" href={href}>
                          {title}
                        </Link>
                        <button
                          className="btn btn-icon btn-ghost min-h-10 min-w-10"
                          type="button"
                          disabled={busy}
                          aria-label={`Remove ${title}`}
                          onClick={() => removeItem.mutate({ itemId: currentId })}
                        >
                          <LuTrash2 aria-hidden="true" size={17} />
                        </button>
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-400">
                        {[variantLabel(item), formatPrice(price) + " each"].filter(Boolean).join(" · ")}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center rounded-full border border-brand-100 dark:border-white/15">
                          <button
                            type="button"
                            className="btn btn-icon btn-ghost min-h-10 min-w-10 rounded-full"
                            aria-label={`Decrease quantity of ${title}`}
                            disabled={busy || item.quantity <= 1}
                            onClick={() => changeQuantity(item, item.quantity - 1)}
                          >
                            <LuMinus aria-hidden="true" size={15} />
                          </button>
                          <span className="min-w-6 text-center text-sm tabular-nums" aria-live="polite">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            className="btn btn-icon btn-ghost min-h-10 min-w-10 rounded-full"
                            aria-label={`Increase quantity of ${title}`}
                            disabled={busy}
                            onClick={() => changeQuantity(item, item.quantity + 1)}
                          >
                            <LuPlus aria-hidden="true" size={15} />
                          </button>
                        </div>
                        <p className="font-bold tabular-nums">{formatPrice(price * item.quantity)}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <aside className="storefront-surface lg:sticky lg:top-24">
            <h2 className="text-xl font-bold">Order summary</h2>
            {checkoutMode && (
              <ul className="mt-4 space-y-2 border-b border-brand-200 pb-4 text-sm dark:border-white/10">
                {items.map((item) => (
                  <li key={cartItemId(item)} className="flex justify-between gap-3">
                    <div className="min-w-0">
                      <p>
                        {item.quantity} × {item.productId?.title ?? "Product"}
                      </p>
                      {variantLabel(item) && (
                        <p className="text-xs text-gray-600 dark:text-gray-400">{variantLabel(item)}</p>
                      )}
                    </div>
                    <span className="shrink-0">{formatPrice(item.quantity * item.finalPrice)}</span>
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt>Subtotal</dt>
                <dd>{formatPrice(pricing?.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Shipping</dt>
                <dd>{pricing?.shippingCost ? formatPrice(pricing.shippingCost) : "Free"}</dd>
              </div>
              {Boolean(pricing?.discount) && (
                <div className="flex justify-between gap-3">
                  <dt>Discount</dt>
                  <dd>−{formatPrice(pricing?.discount)}</dd>
                </div>
              )}
              {walletToUse > 0 && (
                <div className="flex justify-between gap-3">
                  <dt>Wallet</dt>
                  <dd>−{formatPrice(walletToUse)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-brand-200 pt-3 text-lg font-bold dark:border-white/10">
                <dt>{checkoutMode ? "Amount due" : "Total"}</dt>
                <dd>{formatPrice(payable)}</dd>
              </div>
              {sandboxRialsPerDemoDollar > 0 && payable > 0 && (
                <div className="flex justify-between gap-3 text-sm text-gray-600 dark:text-gray-300">
                  <dt>Sandbox payment amount</dt>
                  <dd>{Math.round(payable * sandboxRialsPerDemoDollar).toLocaleString("en-US")} IRR</dd>
                </div>
              )}
            </dl>
            {cart?.coupon ? (
              <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-shop-surface px-3 py-2 text-sm dark:bg-ink-800">
                <span>
                  Code <strong>{cart.coupon.code}</strong>
                </span>
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  disabled={busy}
                  onClick={() => updateCart.mutate({ code: null })}
                >
                  Remove
                </button>
              </div>
            ) : (
              <form
                className="mt-4 flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  applyDiscount();
                }}
              >
                <input
                  className="input min-w-0 flex-1"
                  aria-label="Discount code"
                  placeholder="Discount code"
                  value={discount}
                  onChange={(event) => setDiscount(event.target.value)}
                />
                <button type="submit" className="btn btn-secondary" disabled={busy || !discount.trim()}>
                  {updateCart.isPending ? "Applying…" : "Apply"}
                </button>
              </form>
            )}
            {checkoutMode ? (
              <div className="mobile-purchase-bar md:static md:mt-4 md:block md:border-0 md:bg-transparent md:p-0 md:shadow-none dark:md:bg-transparent">
                <span className="shrink-0 text-sm font-semibold md:hidden">
                  <span className="sr-only">Amount due </span>{formatPrice(payable)}
                </span>
                <button
                  form="checkout-details"
                  type="submit"
                  className="btn btn-primary btn-lg min-w-0 flex-1 whitespace-normal md:w-full"
                  disabled={busy}
                >
                  {checkout.isPending ? "Placing order…" : payable > 0 ? "Continue to payment" : "Place order"}
                </button>
              </div>
            ) : (
              <Link href="/checkout" className="btn btn-primary btn-lg mt-4 w-full">
                Go to checkout <LuArrowRight aria-hidden="true" size={18} />
              </Link>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};

export default CartTable;
