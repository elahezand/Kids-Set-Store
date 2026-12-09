import mongoose from "mongoose";
import type { z } from "zod";
import type { createArticleSchema, updateArticleSchema } from "@/validators/article";
import Article from "@/model/article";
import { paginateList, type ListQuery } from "@/utils/listQuery";
import { slugify } from "@/utils/slugify";
import type { Types } from "mongoose";

const resolveArticleSlug = async (
  title?: string,
  wanted?: string | null,
  excludeId: string | Types.ObjectId | null = null,
) => {
  const base = slugify(wanted || title) || `article-${Date.now()}`;
  const taken = (slug: string) => Article.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });

  if (wanted) return (await taken(base)) ? null : base;

  let slug = base;
  for (let i = 2; await taken(slug); i++) slug = `${base}-${i}`;
  return slug;
};

const getAllArticlesAdmin = async (query: ListQuery = {}) => {
  const filters: Record<string, unknown> = {};

  if (query.category) filters.category = query.category;

  if (query.isPublished !== undefined && query.isPublished !== "all") {
    filters.isPublished = query.isPublished === "true";
  }

  return paginateList(Article, query, {
    defaultLimit: 15,
    search: ["title"],
    filters,
    select: "-content",
    populate: [
      { path: "category", select: "title slug" },
      { path: "author", select: "username" },
    ],
    sort: { createdAt: -1 },
  });
};

const getArticleByIdAdmin = async (id: string | Types.ObjectId) => {
  const article = await Article.findById(id).populate("category", "title slug");

  if (!article) {
    return {
      success: false as const,
      status: 404,
      message: "Article not found",
    };
  }

  return {
    success: true as const,
    data: article,
  };
};

const createArticle = async (authorId: string | Types.ObjectId, data: z.output<typeof createArticleSchema>) => {
  const slug = await resolveArticleSlug(data.title, data.slug);

  if (!slug) {
    return {
      success: false as const,
      status: 409,
      message: "An article with this slug already exists",
    };
  }

  try {
    const article = await Article.create({
      ...data,
      slug,
      author: authorId,
    });

    return {
      success: true as const,
      data: article,
    };
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      return {
        success: false as const,
        status: 409,
        message: "An article with this slug already exists",
      };
    }

    throw err;
  }
};

const updateArticle = async (id: string | Types.ObjectId, data: z.output<typeof updateArticleSchema>) => {
  if (data.slug) {
    const slug = await resolveArticleSlug(data.title, data.slug, id);

    if (!slug) {
      return {
        success: false as const,
        status: 409,
        message: "An article with this slug already exists",
      };
    }

    data = { ...data, slug };
  }

  try {
    const article = await Article.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!article) {
      return {
        success: false as const,
        status: 404,
        message: "Article not found",
      };
    }

    return {
      success: true as const,
      data: article,
    };
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      return {
        success: false as const,
        status: 409,
        message: "An article with this slug already exists",
      };
    }

    throw err;
  }
};

const deleteArticle = async (id: string | Types.ObjectId) => {
  const article = await Article.findByIdAndDelete(id);

  if (!article) {
    return {
      success: false as const,
      status: 404,
      message: "Article not found",
    };
  }

  return {
    success: true as const,
  };
};

export { getAllArticlesAdmin, getArticleByIdAdmin, createArticle, updateArticle, deleteArticle };
