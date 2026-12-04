"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { showErrorToast } from "@/services/client/errors";
import { queryKeys } from "@/services/client/keys";
import { useDelete, useGet, usePatch, usePost } from "@/services/client/query";
import type { AuthError } from "@/services/client/http";
import { shoppingLoginHref } from "@/utils/shoppingLogin";
import { ROUTES } from "@/utils/constants";
import type {
  AddToCartPayload,
  ApiSuccess,
  CartItem,
  CartPricing,
  CartSkipReason,
  CartView,
  CheckoutPayload,
  CheckoutResult,
  RemoveCartItemPayload,
} from "@/types";

type CartResponse = ApiSuccess<CartView>;

const useSetCart = () => {
  const queryClient = useQueryClient();
  return (response?: CartResponse) => {
    if (response?.data) queryClient.setQueryData<CartResponse>(queryKeys.cart, response);
  };
};

export const useCart = ({
  enabled = true,
  initialCart,
  silent = false,
}: { enabled?: boolean; initialCart?: CartView | null; silent?: boolean } = {}) =>
  useGet<CartResponse>("/user/cart", undefined, {
    queryKey: queryKeys.cart,
    enabled,
    retry: false,
    silentError: silent,
    axiosConfig: silent ? { silentAuth: true } : undefined,
    initialData: initialCart ? { success: true, data: initialCart } : undefined,
    staleTime: 30 * 1000,
  });

export const countCartItems = (cart?: CartView | null) =>
  (cart?.items ?? []).reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

const loginForCartItems = ({ items }: AddToCartPayload) => {
  const [item] = items;
  if (!item) return shoppingLoginHref(ROUTES.cart);

  const params = new URLSearchParams({ quantity: String(item.quantity) });
  if (item.variantId) params.set("variant", item.variantId);
  return shoppingLoginHref(ROUTES.product(item.productId) + "?" + params);
};

export const useAddToCart = ({ notify = true }: { notify?: boolean } = {}) => {
  const setCart = useSetCart();
  const router = useRouter();

  const mutation = usePost<CartResponse, AddToCartPayload>("/user/cart/items", {
    axiosConfig: { silentAuth: true },
    onError: (error, payload) => {
      if (!(error as AuthError | null)?._authToastShown) {
        showErrorToast(error, "Could not add to cart");
        return;
      }

      toast.error("Sign in to add this item", {
        action: { label: "Sign in", onClick: () => router.push(loginForCartItems(payload)) },
        duration: 9000,
      });
    },
    onSuccess: (response) => {
      setCart(response);
      if (notify) toast.success("Added to cart");
    },
  });
  const signInHref =
    (mutation.error as AuthError | null)?._authToastShown && mutation.variables
      ? loginForCartItems(mutation.variables)
      : null;

  return { ...mutation, signInHref };
};

export const useUpdateCart = () => {
  const setCart = useSetCart();

  return usePost<CartResponse, { code: string | null }>("/user/cart/discount", {
    errorFallback: "Could not update cart",
    onSuccess: (response, variables) => {
      setCart(response);
      toast.success(variables.code === null ? "Discount code removed" : "Discount code applied");
    },
  });
};

export const useRemoveCartItem = () => {
  const setCart = useSetCart();

  return useDelete<CartResponse, RemoveCartItemPayload>(({ itemId }) => "/user/cart/items/" + itemId, {
    errorFallback: "Could not remove product",
    onSuccess: (response) => {
      setCart(response);
      toast.success("Product removed");
    },
  });
};

export const useSetCartQuantity = () => {
  const setCart = useSetCart();
  return usePatch<CartResponse, { itemId: string; quantity: number }>(({ itemId }) => "/user/cart/items/" + itemId, {
    onSuccess: setCart,
    errorFallback: "Could not update quantity",
  });
};

export const useCheckout = () => {
  const queryClient = useQueryClient();

  return usePost<ApiSuccess<CheckoutResult>, CheckoutPayload>("/user/order/checkout", {
    onSuccess: async (response) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.cart });

      const paymentUrl = response.data?.paymentUrl;
      if (paymentUrl) {
        toast.success("Redirecting to the payment gateway...");
        window.location.href = paymentUrl;
        return;
      }

      toast.success("Order placed successfully!");
      window.location.href = ROUTES.dashboard.orders;
    },
    onError: (error) => {
      showErrorToast(error, "Failed to create order");
      queryClient.invalidateQueries({ queryKey: queryKeys.cart });
    },
  });
};

export const newIdempotencyKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const getPayable = (pricing: CartPricing | undefined, walletBalance: number, useWallet: boolean) => {
  const total = pricing?.total ?? 0;
  const walletToUse = useWallet ? Math.min(walletBalance, total) : 0;
  return { walletToUse, payable: Math.max(total - walletToUse, 0) };
};

export const cartItemId = (item: CartItem) => String(item.variantId || item.productId?._id || item.productId);

export const CART_SKIP_MESSAGES: Record<CartSkipReason, string> = {
  out_of_stock: "is out of stock",
  insufficient_stock: "does not have enough stock",
  product_not_found: "no longer exists",
  product_not_available: "is not available any more",
  variant_not_found: "option no longer exists",
  missing_variant_id: "needs an option to be chosen",
  missing_product_id: "is missing",
  price_not_available: "has no price",
};
