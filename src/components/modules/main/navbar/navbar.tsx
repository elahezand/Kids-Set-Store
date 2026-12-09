import Link from "next/link";
import { LuSearch, LuUserRound } from "react-icons/lu";
import CartCount from "@/components/modules/main/navbar/cartCount";
import DesktopMenu from "@/components/modules/main/navbar/desktopMenu";
import FavoritesCount from "@/components/modules/main/navbar/favoritesCount";
import MobileMenu from "@/components/modules/main/navbar/mobileMenu";
import NavbarShell from "@/components/modules/main/navbar/navbarShell";
import SiteLogo from "@/components/modules/ui/siteLogo";
import ThemeToggle from "@/components/modules/ui/themeToggle";
import connectToDB from "@/configs/db";
import * as categoryService from "@/services/server/public/category";
import * as favoriteService from "@/services/server/user/favorite";
import { getMe } from "@/utils/auth/authGuard";
import { ROUTES } from "@/utils/constants";
import type { CategoryNode } from "@/types";

export default async function Navbar() {
  await connectToDB();

  const [user, tree] = await Promise.all([getMe(), categoryService.getAllCategories() as Promise<CategoryNode[]>]);

  const username: string | null = user?.username || null;
  const isLoggedIn = Boolean(user);
  const favoriteCount: number = user ? (await favoriteService.getFavoriteCount(user._id)).data.count : 0;

  const search = (
    <Link
      href={ROUTES.products + "#catalog-search"}
      className="flex size-10 items-center justify-center rounded-full hover:bg-brand-100 dark:hover:bg-white/10"
      aria-label="Search products"
    >
      <LuSearch aria-hidden="true" className="size-5" />
    </Link>
  );

  return (
    <NavbarShell>
      <div className="mx-auto flex h-full w-full max-w-container items-center justify-between gap-3 px-4 sm:px-6">
        <Link href={ROUTES.home} className="flex shrink-0 items-center text-2xl font-bold" aria-label="Home">
          <SiteLogo className="text-xl sm:text-2xl" />
        </Link>

        <DesktopMenu tree={tree} username={username} />

        <div className="hidden shrink-0 items-center gap-4 text-2xl lg:flex xl:gap-5">
          {search}
          <ThemeToggle animate />
          <CartCount isLoggedIn={isLoggedIn} />
          <FavoritesCount isLoggedIn={isLoggedIn} initialCount={favoriteCount} />
        </div>

        <div className="flex items-center gap-1 text-xl lg:hidden">
          {search}
          <CartCount isLoggedIn={isLoggedIn} />
          <Link
            href={username ? ROUTES.dashboard.home : ROUTES.login}
            aria-label={username ? "My account" : "Sign up or log in"}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-shop-brown hover:bg-brand-200 dark:bg-ink-800 dark:text-shop-cream dark:hover:bg-ink-700"
          >
            <LuUserRound className="size-5" aria-hidden="true" />
          </Link>
          <MobileMenu tree={tree} username={username} favoriteCount={favoriteCount} />
        </div>
      </div>
    </NavbarShell>
  );
}
