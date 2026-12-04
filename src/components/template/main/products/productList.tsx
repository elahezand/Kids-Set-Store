"use client";

import Link from "next/link";
import { LuSearch } from "react-icons/lu";
import { ROUTES } from "@/utils/constants";
import LoadMore from "@/components/modules/main/loadMore";
import ProductCard from "@/components/modules/main/productCard";
import { useProductListing } from "@/services/client/listing";
import type { ListingQuery, Paginated, ProductDoc } from "@/types";

interface ProductListProps {
  query: ListingQuery;
  initialPage: Paginated<ProductDoc>;
  limit?: number;
}

export default function ProductList({ query, initialPage, limit = 12 }: ProductListProps) {
  const { products, fetchNextPage, hasNextPage, isFetchingNextPage } = useProductListing(
    { ...query, limit: String(limit) },
    initialPage
  );

  if (!products.length) {
    return (
      <div className="rounded-3xl border border-brand-100 bg-brand-50 px-6 py-12 text-center dark:border-white/10 dark:bg-ink-800">
        <LuSearch aria-hidden="true" className="mx-auto mb-4 size-8 text-brand-500" />
        <h2 className="text-xl font-bold">No matching products</h2>
        <Link href={ROUTES.products} className="btn btn-secondary mt-5">
          Clear filters
        </Link>
      </div>
    );
  }

  return (
    <>
      <p role="status" className="mb-3 text-sm text-gray-700 dark:text-gray-300">
        {products.length} {products.length === 1 ? "product" : "products"} shown
      </p>
      <div className="grid w-full grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
        {products.map((item) => (
          <ProductCard key={item._id} {...item} />
        ))}
      </div>

      <LoadMore
        hasMore={Boolean(hasNextPage)}
        isLoading={isFetchingNextPage}
        onLoadMore={() => fetchNextPage()}
        count={products.length}
        limit={limit}
        noun="products"
      />
    </>
  );
}
