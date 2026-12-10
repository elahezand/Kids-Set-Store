import mongoose from "mongoose";
import type { z } from "zod";
import type { createArticleSchema, updateArticleSchema } from "@/validators/article";
import Article from "@/model/article";
import {  type ListQuery } from "@/utils/listQuery";
import { buildListQuery,listLimit } from "@/utils/listQuery";
import { slugify } from "@/utils/slugify";
import type { Types } from "mongoose";
import { paginate } from "@/utils/paginate";

const resolveArticleSlug = async (title: string) => {
  const base = slugify(title) || `article-${Date.now()}`;
  let slug = base;
  for (let i = 2; await Article.exists({ slug }); i++) slug = `${base}-${i}`;
  return slug;
};

const getAllArticlesAdmin = (query: ListQuery = {}) => {
  return paginate(Article, {
    limit: listLimit(query, 15, 100),
    cursor: query.cursor || null,
    filters: buildListQuery(query, {
      search: ["title"],
      base: {
        ...(query.category ? { category: query.category } : {}),
        ...(query.isPublished === "true" || query.isPublished === "false"
          ? { isPublished: query.isPublished === "true" }
          : {}),
      },
    }),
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
  const slug = await resolveArticleSlug(data.title);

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
