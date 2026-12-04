import { safeShoppingReturn } from "@/utils/shoppingLogin";
import { redirect } from "next/navigation";
import AuthForms from "@/components/template/main/login-register/authForms";
import { getMe } from "@/utils/auth/authGuard";
import { ROUTES } from "@/utils/constants";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log in / Sign up | SET KIDS",
  robots: { index: false, follow: false },
};

export default async function LoginRegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { returnTo } = await searchParams;
  if (await getMe())
    redirect(safeShoppingReturn(typeof returnTo === "string" ? returnTo : undefined) ?? ROUTES.dashboard.home);
  return <AuthForms />;
}
