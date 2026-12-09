import ArticlesSlider from "@/components/template/main/index/articlesSlider";
import { cache } from "react";
import Categories from "@/components/template/main/index/categories";
import CustomerReviews, { type CustomerReview } from "@/components/template/main/index/customerReviews";
import Latest from "@/components/template/main/index/latest";
import HomeSectionMotion from "@/components/template/main/index/homeSectionMotion";
import ProductSlider from "@/components/template/main/index/productSlider";
import Promote from "@/components/template/main/index/promote/promote";
import connectToDB from "@/configs/db";
import * as articleService from "@/services/server/public/article";
import * as categoryService from "@/services/server/public/category";
import * as commentService from "@/services/server/public/comment";
import * as productService from "@/services/server/public/product";
import * as statService from "@/services/server/public/stats";
import { toPlain } from "@/utils/format";
import { toProductCards } from "@/utils/productView";
import type { ArticleSummary, CategoryNode, ProductDoc, PublicStats } from "@/types";

const HOME_LIMIT = 15;
const BEST_SELLER_LIMIT = 6;

async function load<T>(label: string, query: () => Promise<unknown>, fallback: T): Promise<T> {
  try {
    await connectToDB();
    return ((await query()) as T) ?? fallback;
  } catch (error) {
    console.error(`[home] ${label} failed:`, error);
    return fallback;
  }
}

const loadBestSellers = cache(() =>
  load<ProductDoc[]>("best sellers", () => productService.getBestSellingProducts(BEST_SELLER_LIMIT), [])
);

export async function LatestSection() {
  const [products, bestSellers] = await Promise.all([
    load<ProductDoc[]>("latest", () => productService.getLatestProducts(HOME_LIMIT + BEST_SELLER_LIMIT), []),
    loadBestSellers(),
  ]);
  const bestSellerIds = new Set(bestSellers.map(({ _id }) => String(_id)));
  const latest = products.filter(({ _id }) => !bestSellerIds.has(String(_id))).slice(0, HOME_LIMIT);
  return latest.length ? <HomeSectionMotion><Latest products={toProductCards(latest)} /></HomeSectionMotion> : null;
}

export async function BestSellersSection() {
  const products = await loadBestSellers();
  if (!products.length) return null;

  return (
    <ProductSlider
      eyebrow="Popular right now"
      title="Best Sellers"
      href="/products?sort=bestSelling"
      products={toProductCards(products)}
    />
  );
}

export async function CategoriesSection() {
  const categories = await load<CategoryNode[]>("categories", () => categoryService.getAllCategories(), []);
  return <Categories categories={toPlain(categories.slice(0, 5))} />;
}

export async function CustomerReviewsSection() {
  const reviews = await load<CustomerReview[] | null>(
    "customer reviews",
    () => commentService.getLatestHomeReviews(),
    null
  );
  if (!reviews?.length) return null;
  return <HomeSectionMotion><CustomerReviews reviews={toPlain(reviews)} /></HomeSectionMotion>;
}

export async function ArticlesSection() {
  const result = await load<{ data: ArticleSummary[] }>(
    "articles",
    () => articleService.getPublicArticles({ limit: HOME_LIMIT }),
    { data: [] }
  );
  if (!result.data?.length) return null;

  return <ArticlesSlider articles={toPlain(result.data)} />;
}

export async function PromoteSection() {
  const stats = await load<PublicStats | null>("stats", () => statService.getPublicStats(), null);
  return <Promote stats={toPlain(stats)} />;
}
