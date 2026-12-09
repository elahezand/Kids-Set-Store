import SectionHeader from "@/components/modules/main/sectionHeader";
import { shoppingLoginHref } from "@/utils/shoppingLogin";
import { redirect } from "next/navigation";
import Breadcrumb from "@/components/modules/main/breadcrumb";
import FavoriteItems from "@/components/template/main/favorites/favoriteItems";
import connectToDB from "@/configs/db";
import * as favoriteService from "@/services/server/user/favorite";
import { getMe } from "@/utils/auth/authGuard";
import { ROUTES } from "@/utils/constants";
import { toInitialPage } from "@/utils/initialPage";
import type { Metadata } from "next";
import type { FavoriteEntry, Pagination } from "@/types";

export const metadata: Metadata = {
  title: "My Favorites | SET KIDS",
  description: "Products you saved for later.",
  robots: { index: false, follow: false },
};

const LIMIT = 20;

type FavoritesResult = { data: FavoriteEntry[]; pagination: Pagination };

export default async function FavoritesPage() {
  await connectToDB();

  const user = await getMe();
  if (!user) redirect(shoppingLoginHref(ROUTES.favorites));
  const result = (await favoriteService.getUserFavorites(user._id, { limit: LIMIT })) as FavoritesResult;

  return (
    <div className="page-container">
      <Breadcrumb route="favorites" title="Favorites" />
      <SectionHeader as="h1" title="Favorites" />
      <div className="storefront-surface">
        <FavoriteItems initialPage={toInitialPage(result, LIMIT)} limit={LIMIT} />
      </div>
    </div>
  );
}
