import { ROUTES } from "@/utils/constants";

export function safeShoppingReturn(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return null;

  const url = new URL(value, "https://setkids.invalid");
  if (url.origin !== "https://setkids.invalid") return null;
  const allowed = [ROUTES.home, ROUTES.products, ROUTES.cart, "/checkout", ROUTES.favorites];
  if (!allowed.includes(url.pathname) && !/^\/products\/[a-f0-9]{24}$/i.test(url.pathname)) return null;

  return url.pathname + url.search;
}

export const shoppingLoginHref = (returnTo: string) => ROUTES.login + "?" + new URLSearchParams({ returnTo });
