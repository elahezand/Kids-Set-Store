import type { z } from "zod";
import type { Types } from "mongoose";
import type { CategoryDetail, CategoryFilter } from "@/types/category";
import type { createProductSchema, updateProductSchema } from "@/validators/product";
import Product from "@/model/product";
import { listLimit, type ListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";
import { buildProductFilters } from "@/utils/productFilters";
import invalidateCache from "@/utils/cache";
import { PROTECTED_FIELDS } from "@/services/server/shared/product";
import { isValidObjectId } from "mongoose";
import * as categoryService from "@/services/server/public/category";
import { calcFinalPrice } from "@/utils/pricing";
import { CATEGORY_LOCKED_ATTRIBUTES, VARIANT_FILTER_SLUGS } from "@/validators/product";

type Specs = Map<string, string> | Record<string, string>;
type CheckedVariant = { attributes?: Specs; finalPrice?: number | null; price?: number; discount?: number; sku?: string };
type CategoryCheck = { categoryPath?: (string | Types.ObjectId | { _id: unknown })[]; variants?: CheckedVariant[]; specs?: Specs };
type UploadedImage = { filename: string };

const attributeOf = (variant: CheckedVariant, key: string) =>
  variant?.attributes instanceof Map ? variant.attributes.get(key) : variant?.attributes?.[key];

const fail422 = (message: string) => ({ success: false as const, status: 422, message });

const specOf = (specs: Specs, key: string) => (specs instanceof Map ? specs.get(key) : specs?.[key]);

const checkProductAgainstCategory = async ({ categoryPath = [], variants = [], specs = {} }: CategoryCheck) => {
  for (const variant of variants) {
    if (variant.finalPrice === undefined) continue;
    const expected = calcFinalPrice(variant.price, variant.discount);
    if (Math.abs(Number(variant.finalPrice) - expected) > 0.01) {
      return fail422(`Final price of ${variant.sku || "a variant"} should be ${expected}`);
    }
  }

  const deepest = categoryPath[categoryPath.length - 1];
  if (!deepest) return null;

  const category = await categoryService.getCategoryById(String(typeof deepest === "object" && "_id" in deepest ? deepest._id ?? deepest : deepest));
  if (!category) return fail422("The chosen category doesn't exist");

  return matchCategory(category, { variants, specs });
};

const matchCategory = (category: Pick<CategoryDetail, "title" | "filters">, { variants = [], specs = {} }: CategoryCheck) => {
  const filters = category.filters || [];
  const isChoice = (f: CategoryFilter) => ["select", "radio"].includes(f.type) && f.options?.length;
  const hasOption = (f: CategoryFilter, value: unknown) => f.options.some((o) => String(o.value).toLowerCase() === String(value).toLowerCase());

  for (const slug of CATEGORY_LOCKED_ATTRIBUTES) {
    const filter = filters.find((f) => String(f.slug).toLowerCase() === slug && isChoice(f));
    if (!filter) continue;

    const wrong = variants
      .map((variant) => attributeOf(variant, slug))
      .find((value) => value && !hasOption(filter, value));
    if (wrong) return fail422(`${filter.name || slug} "${wrong}" is not an option of ${category.title}`);
  }

  for (const filter of filters) {
    if (VARIANT_FILTER_SLUGS.includes(String(filter.slug).toLowerCase())) continue;

    const value = specOf(specs, filter.slug);
    const empty = value === undefined || value === null || String(value).trim() === "";

    if (empty) {
      if (filter.required) return fail422(`${filter.name} is required for ${category.title}`);
      continue;
    }
    if (filter.type === "boolean" && String(value) !== "true") {
      return fail422(`${filter.name} must be yes or empty`);
    }
    if (isChoice(filter) && !hasOption(filter, value)) {
      return fail422(`"${value}" is not an option of ${filter.name}`);
    }
  }

  return null;
};

const EDITABLE_PRODUCT_STATUSES = ["draft", "active", "inactive"] as const;

const uploadedPaths = (files: UploadedImage[] = []) => files.map((f) => `/products/images/${f.filename}`);

const pickProductStatus = (status: string | undefined) => EDITABLE_PRODUCT_STATUSES.find((candidate) => candidate === status);

const getAllProductsAdmin = async (query: ListQuery = {}) => {
  const filters = await buildProductFilters(query, {
    isAdmin: true,
  });

  const limit = listLimit(query, 21, 99);

  return paginate(Product, {
    limit: limit,
    cursor: query.cursor || null,
    filters: filters,
    populate: "categoryPath",
    sort: {
      _id: -1,
    },
  });
};

const changeStatus = async (id: string, status: string) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid product id",
    };
  }

  const product = await Product.findById(id);

  if (!product) {
    return {
      success: false as const,
      status: 404,
      message: "Product not found",
    };
  }

  const updated = await Product.findByIdAndUpdate(id, { status }, { returnDocument: "after" });

  await invalidateCache("/api/products*");

  return {
    success: true as const,
    data: updated,
  };
};

const createStoreProduct = async (data: z.output<typeof createProductSchema>, files: UploadedImage[] = []) => {
  const categoryError = await checkProductAgainstCategory(data);
  if (categoryError) return categoryError;

  const payload = {
    ...data,
  };

  payload.images = [...(data.images || []), ...uploadedPaths(files)];

  payload.status = pickProductStatus(data.status) || "draft";

  const product = await Product.create(payload);

  await invalidateCache("/api/products*");

  return {
    success: true as const,
    data: product,
  };
};

const updateProduct = async (id: string, data: z.output<typeof updateProductSchema>, files: UploadedImage[] = []) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid product id",
    };
  }

  const product = await Product.findById(id);

  if (!product) {
    return {
      success: false as const,
      status: 404,
      message: "Product not found",
    };
  }

  if (data.categoryPath || data.variants || data.specs) {
    const categoryError = await checkProductAgainstCategory({
      categoryPath: data.categoryPath ?? product.categoryPath,
      variants: data.variants ?? product.variants,
      specs: data.specs ?? product.specs,
    });
    if (categoryError) return categoryError;
  }

  const updateData: Record<string, unknown> = {
    ...data,
  };

  PROTECTED_FIELDS.forEach((field) => {
    delete updateData[field];
  });

  const status = pickProductStatus(data.status);

  if (status) {
    updateData.status = status;
  }

  if (data.images || files?.length) {
    updateData.images = [...(data.images ?? product.images), ...uploadedPaths(files)];
  }

  Object.assign(product, updateData);

  await product.save();

  await invalidateCache("/api/products*");

  return {
    success: true as const,
    data: {
      product,
      needsReview: false,
    },
  };
};

const deleteProduct = async (id: string) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid product id",
    };
  }

  const product = await Product.findById(id);

  if (!product) {
    return {
      success: false as const,
      status: 404,
      message: "Product not found",
    };
  }

  product.status = "deleted";

  await product.save();

  await invalidateCache("/api/products*");

  return {
    success: true as const,
  };
};

const getProductPreview = async (id: string) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid product id",
    };
  }

  const productData = await Product.findById(id).populate("categoryPath", "_id title slug").lean();

  if (!productData) {
    return {
      success: false as const,
      status: 404,
      message: "Product not found",
    };
  }

  return {
    success: true as const,
    data: {
      productData,
      preview: true,
    },
  };
};

export {
  matchCategory,
  createStoreProduct,
  updateProduct,
  deleteProduct,
  getProductPreview,
  getAllProductsAdmin,
  changeStatus,
};
