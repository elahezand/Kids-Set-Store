import mongoose from "mongoose";
import Category from "@/model/category";
import AppError from "@/utils/AppError";
import { buildListQuery } from "@/utils/listQuery";

export function escapeRegex(text: unknown) {
  return String(text).replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

export function normalizeSearchText(str: unknown) {
  return String(str ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[-'']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const looseWordRegex = (word: string) => new RegExp(word.split("").map(escapeRegex).join("[^a-z0-9]*"), "i");

const exactAny = (raw: unknown) => {
  const regexes = String(raw)
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 10)
    .map((value) => new RegExp(`^${escapeRegex(value.slice(0, 50))}$`, "i"));

  if (!regexes.length) return null;
  return regexes.length === 1 ? regexes[0] : { $in: regexes };
};

const MAX_SEARCH_WORDS = 5;

export async function buildProductFilters(query: Record<string, unknown>, { isAdmin = false } = {}) {
  const filters: Record<string, unknown> = buildListQuery(
    { preset: query.preset, from: query.from, to: query.to, status: isAdmin ? query.status : undefined },
    { base: { status: isAdmin ? { $ne: "deleted" } : "active" } },
  );
  const andConditions = [];

  if (query.hasPhoto === "true") {
    filters["images.0"] = { $exists: true };
  }

  if (query.sku) {
    filters["variants.sku"] = String(query.sku).trim();
  }

  if (query.category) {
    const categoryDoc = await Category.findOne({
      slug: String(query.category).trim().toLowerCase(),
    })
      .select("_id")
      .lean();

    filters.categoryPath = categoryDoc ? categoryDoc._id : null;
  } else if (typeof query.categoryId === "string" && mongoose.Types.ObjectId.isValid(query.categoryId)) {
    filters.categoryPath = new mongoose.Types.ObjectId(query.categoryId);
  }

  const priceFilter: { $gte?: number; $lte?: number } = {};

  if (query.price) {
    const priceStr = String(query.price);
    if (priceStr.includes("-")) {
      const [minStr, maxStr] = priceStr.split("-");
      if (minStr !== "" && !isNaN(Number(minStr))) priceFilter.$gte = Number(minStr);
      if (maxStr !== "" && !isNaN(Number(maxStr))) priceFilter.$lte = Number(maxStr);
    } else if (!isNaN(Number(priceStr))) {
      filters.minPrice = Number(priceStr);
    }
  }
  if (query.min !== undefined && query.min !== "" && !isNaN(Number(query.min))) {
    priceFilter.$gte = Number(query.min);
  }
  if (query.max !== undefined && query.max !== "" && !isNaN(Number(query.max))) {
    priceFilter.$lte = Number(query.max);
  }
  if (Object.keys(priceFilter).length) filters.minPrice = priceFilter;

  if (query.tags) {
    const tagsArray = String(query.tags)
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tagsArray.length > 0) filters.tags = { $in: tagsArray };
  }

  if (query.rating) {
    const minRating = Number(query.rating);
    if (!isNaN(minRating)) filters["metrics.score"] = { $gte: minRating };
  }

  const variantMatch: Record<string, unknown> = {};
  for (const key of ["size", "color"]) {
    if (query[key]) {
      const match = exactAny(query[key]);
      if (match) variantMatch[`attributes.${key}`] = match;
    }
  }
  if (query.inStock === "true") variantMatch.stock = { $gt: 0 };
  if (query.onSale === "true") variantMatch.discount = { $gt: 0 };
  if (Object.keys(variantMatch).length) {
    filters.variants = { $elemMatch: variantMatch };
  }

  const specs: Record<string, unknown> = {};
  if (query.material) specs.material = query.material;

  if (query.filter) {
    let parsedFilter;
    try {
      parsedFilter = JSON.parse(String(query.filter));
    } catch {
      throw new AppError(400, "Invalid 'filter' query parameter: must be valid JSON");
    }
    if (parsedFilter && typeof parsedFilter === "object") Object.assign(specs, parsedFilter);
  }

  for (const [key, value] of Object.entries(specs)) {
    if (!/^[a-z0-9_-]{1,40}$/i.test(key)) continue;
    const match = exactAny(Array.isArray(value) ? value.join(",") : value);
    if (match) filters[`specs.${key}`] = match;
  }

  if (query.q) {
    const allWords = normalizeSearchText(query.q).slice(0, 100).split(" ").filter(Boolean);
    const longWords = allWords.filter((word) => word.length > 1);
    const words = (longWords.length ? longWords : allWords).slice(0, MAX_SEARCH_WORDS);

    for (const word of words) {
      const regex = looseWordRegex(word);
      andConditions.push({ $or: [{ title: regex }, { tags: regex }] });
    }
  }

  if (andConditions.length > 0) filters.$and = andConditions;

  return filters;
}
