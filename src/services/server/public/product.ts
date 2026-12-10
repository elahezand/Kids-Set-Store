import { listLimit, type ListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";
import { isValidObjectId, type SortOrder, type Types } from "mongoose";

import Product from "@/model/product";
import { buildProductFilters } from "@/utils/productFilters";
import logger from "@/utils/logger";
import { findProductForDetail } from "@/services/server/shared/product";

const LIST_FIELDS =
  "title slug images minPrice price variants metrics status categoryPath tags shortIdentifier createdAt";

const SORTS: Record<string, Record<string, SortOrder>> = {
  latest: { _id: -1 },
  price: { minPrice: 1 },
  "price-desc": { minPrice: -1 },
  popularity: { "metrics.score": -1 },
  bestSelling: { "metrics.sold": -1 },
};


const resolveSort = (query: ListQuery) => SORTS[String(query.sort)] || SORTS.latest;

const getAllProducts = async (query: ListQuery = {}) => {
  const filters = await buildProductFilters(query);

  return paginate(Product, {
    limit: listLimit(query, 12, 99),
    cursor: query.cursor || null,
    filters: filters,
    select: LIST_FIELDS,
    populate: [
      {
        path: "categoryPath",
        select: "_id title slug",
      },
    ],
    sort: resolveSort(query),
  });
};

const getLatestProducts = async (limit = 10) => {
  const { data } = await getAllProducts({ limit, sort: "latest" });
  return data;
};

const getBestSellingProducts = async (limit = 10) => {
  const { data } = await getAllProducts({ limit, sort: "bestSelling" });
  return data;
};

const getRelatedProducts = async (product: { _id?: unknown; categoryPath?: unknown[] | null }, limit = 5) => {
  if (!product?._id) return [];

  const categoryIds = (product.categoryPath ?? []).map((c) => typeof c === "object" && c && "_id" in c ? c._id ?? c : c);

  return Product.find({
    status: "active",
    _id: { $ne: product._id },
    ...(categoryIds.length ? { categoryPath: { $in: categoryIds } } : {}),
  })
    .select(LIST_FIELDS)
    .sort({ _id: -1 })
    .limit(listLimit({ limit }, 5, 20))
    .lean();
};

const getProductById = async (id: string | Types.ObjectId, { countView = false } = {}) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid product id",
    };
  }

  const productData = await findProductForDetail(id);

  if (!productData || productData.status !== "active") {
    return {
      success: false as const,
      status: 404,
      message: "Product not found",
    };
  }

  if (countView) {
    Product.updateOne({ _id: id }, { $inc: { "metrics.views": 1 } }).catch((err) =>
      logger.error("[product] could not count view:", err)
    );
  }

  return {
    success: true as const,
    data: productData,
  };
};



export { getAllProducts, getLatestProducts, getBestSellingProducts, getRelatedProducts, getProductById };
