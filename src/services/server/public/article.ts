import Article from "@/model/article";
import Category from "@/model/category";
import { isValidObjectId, type Types } from "mongoose";
import { paginateList, listLimit } from "@/utils/listQuery";
import { normalizeImageSrc } from "@/utils/normalizeImageSrc";

const escapeRegex = (text: unknown) => String(text).replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
const normalizeCover = <T extends { cover?: string | null }>(article: T) =>
  article.cover ? { ...article, cover: normalizeImageSrc(article.cover) } : article;

const getPublicArticles = async (query: { limit?: string | number; category?: string; q?: string; cursor?: string } = {}) => {
  const limit = listLimit(query, 15, 50);

  const filters: { isPublished: boolean; category?: string | Types.ObjectId; $or?: Record<string, { $regex: RegExp }>[] } = {
    isPublished: true,
  };

  const category = String(query.category ?? "").trim();

  if (category) {
    if (isValidObjectId(category)) {
      filters.category = category;
    } else {
      const categoryDoc = await Category.findOne({ slug: category }).select("_id").lean();

      if (!categoryDoc) {
        return {
          data: [],
          pagination: { hasMore: false, nextCursor: null },
        };
      }

      filters.category = categoryDoc._id;
    }
  }

  const q = String(query.q ?? "")
    .trim()
    .slice(0, 100);

  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");

    filters.$or = [{ title: { $regex: regex } }, { excerpt: { $regex: regex } }];
  }

  const result = await paginateList(Article, { limit, cursor: query.cursor }, {
    filters,
    sort: { _id: -1 },
    populate: [
      { path: "category", select: "title slug" },
      { path: "author", select: "name username" },
    ],
    select: "-content",
  });
  return { ...result, data: result.data.map(normalizeCover) };
};

const getPublicArticleCategories = async () => {
  const ids = await Article.distinct("category", {
    isPublished: true,
    category: { $ne: null },
  });

  if (!ids.length) return [];

  const categories = await Category.find({ _id: { $in: ids } })
    .select("title slug")
    .sort({ title: 1 })
    .lean();

  return categories.map(({ title, slug }) => ({ title, slug }));
};

const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return String(value);
  }
};

const getPublicArticleById = async (idOrSlug: string) => {
  const filter = isValidObjectId(idOrSlug) ? { _id: idOrSlug } : { slug: safeDecode(idOrSlug).toLowerCase() };

  const article = await Article.findOneAndUpdate(
    {
      ...filter,
      isPublished: true,
    },
    {
      $inc: { views: 1 },
    },
    {
      returnDocument: "after",
    }
  )
    .populate("category", "title slug")
    .populate("author", "name username")
    .lean();

  if (!article) {
    return {
      success: false as const,
      status: 404,
      message: "Article not found",
    };
  }

  return {
    success: true as const,
    data: normalizeCover(article),
  };
};

const getOtherPublicArticles = async (excludeId: string | Types.ObjectId, limit = 4) => {
  return Article.find({
    _id: { $ne: excludeId },
    isPublished: true,
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .select("title slug")
    .lean();
};

const articleService = {
  getPublicArticles,
  getPublicArticleCategories,
  getPublicArticleById,
  getOtherPublicArticles,
};

export default articleService;
