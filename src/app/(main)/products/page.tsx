import SectionHeader from "@/components/modules/main/sectionHeader";
import Breadcrumb from "@/components/modules/main/breadcrumb";
import FilterSection from "@/components/template/main/products/filterSection";
import ProductList from "@/components/template/main/products/productList";
import connectToDB from "@/configs/db";
import * as categoryService from "@/services/server/public/category";
import * as productService from "@/services/server/public/product";
import { toPlain } from "@/utils/format";
import { toInitialPage } from "@/utils/initialPage";
import { listKey, toQuery } from "@/utils/searchParams";
import type { Metadata } from "next";
import type { CategoryDetail, CategoryNode, ListingQuery, PageProps, Pagination, ProductDoc } from "@/types";

const DEFAULT_LIMIT = 15;

type ListingResult = { data: ProductDoc[]; pagination: Pagination };

const getCategory = async (slug?: string) =>
  slug ? ((await categoryService.getCategoryBySlug(slug)) as CategoryDetail | null) : null;

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const query = toQuery<keyof ListingQuery>(await searchParams);

  await connectToDB();
  const category = await getCategory(query.category);
  const filtered = Object.keys(query).some((key) => key !== "category");

  return {
    title: category ? `${category.title} | SET KIDS` : "All Products | SET KIDS",
    description:
      category?.description ||
      (category ? `Explore our ${category.title} collection.` : "Browse our full collection of kids clothing."),
    ...(filtered && { robots: { index: false, follow: true } }),
  };
}

export default async function ProductsPage({ searchParams }: PageProps) {
  await connectToDB();

  const { cursor: _cursor, limit: rawLimit, ...query } = toQuery<keyof ListingQuery>(await searchParams);
  const limit = Math.min(Math.max(Number(rawLimit) || DEFAULT_LIMIT, 1), 50);

  const [tree, category, result] = await Promise.all([
    categoryService.getAllCategories() as Promise<CategoryNode[]>,
    getCategory(query.category),
    productService.getAllProducts({ ...query, limit }) as Promise<ListingResult>,
  ]);

  const title = category?.title || (query.q ? `Search: ${query.q}` : "Shop all");

  return (
    <div className="page-container">
      <Breadcrumb route="products" title={title} />

      <SectionHeader as="h1" title={title} />

      <FilterSection categories={tree} categoryFilters={toPlain(category?.filters ?? [])} />

      <div className="storefront-surface">
        <ProductList
          key={listKey(query)}
          query={query as ListingQuery}
          initialPage={toInitialPage(result, limit)}
          limit={limit}
        />
      </div>
    </div>
  );
}
