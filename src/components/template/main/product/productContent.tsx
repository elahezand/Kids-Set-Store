"use client";

import Details from "@/components/template/main/product/details";
import Gallery from "@/components/template/main/product/gallery";
import Tabs from "@/components/template/main/product/tabs";
import { useVariantSelection } from "@/services/client/product";
import type { ProductView } from "@/types";

interface ProductContentProps {
  product: ProductView;
  commentsCount: number;
  isFavorited?: boolean;
  initialVariantId?: string;
  initialQuantity?: number;
}

const ProductContent = ({
  product,
  commentsCount,
  isFavorited,
  initialVariantId,
  initialQuantity,
}: ProductContentProps) => {
  const selection = useVariantSelection(product, initialVariantId);

  return (
    <>
      <div className="storefront-surface flex flex-col gap-6 md:flex-row md:gap-8 lg:gap-12">
        <Gallery images={product.images} title={product.name} />
        <Details
          product={product}
          commentsCount={commentsCount}
          selection={selection}
          isFavorited={isFavorited}
          initialQuantity={
            (selection.selected?._id ?? null) === (initialVariantId ?? null) ? initialQuantity : undefined
          }
        />
      </div>

      <Tabs longDescription={product.longDescription} specs={product.specs} />
    </>
  );
};

export default ProductContent;
