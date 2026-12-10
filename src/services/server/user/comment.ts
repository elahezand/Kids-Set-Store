import mongoose from "mongoose";
import type { z } from "zod";
import type { createCommentSchema } from "@/validators/comment";
import Comment from "@/model/comment";
import Product from "@/model/product";
import Order from "@/model/order";
import { isValidObjectId } from "mongoose";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";

const getMine = async (userId: mongoose.Types.ObjectId | string, query: ListQuery = {}) =>
  paginate(Comment, {
    limit: listLimit(query, 10, 50),
    cursor: query.cursor || null,
    filters: buildListQuery(query, { base: { user: userId, deletedAt: null }, statuses: ["pending", "approved", "rejected"] }),
    select: "body rating status product createdAt",
    populate: { path: "product", select: "title" },
    sort: { _id: -1 },
  });

const create = async (userId: mongoose.Types.ObjectId | string, data: Omit<z.output<typeof createCommentSchema>, "productId"> & { product: string }) => {
  const { product, ...rest } = data;

  if (!isValidObjectId(product)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid product",
    };
  }

  const targetProduct = await Product.findById(product).select("_id").lean();

  if (!targetProduct) {
    return {
      success: false as const,
      status: 404,
      message: "Product not found",
    };
  }

  const existingReview = await Comment.findOne({
    user: userId,
    product,
    parentId: null,
    deletedAt: null,
  }).lean();

  if (existingReview) {
    return {
      success: false as const,
      status: 409,
      message: "You have already reviewed this product",
    };
  }

  const order = await Order.findOne({
    user: userId,
    "items.productId": product,
    $or: [{ paymentStatus: "paid" }, { status: "completed" }],
  })
    .sort({ createdAt: -1 })
    .lean();

  if (!order) {
    return {
      success: false as const,
      status: 403,
      message: "You can only review products you have purchased and paid for",
    };
  }

  try {
    const comment = await Comment.create({
      ...rest,
      user: userId,
      product,
      verifiedPurchase: true,
      parentId: null,
    });

    return {
      success: true as const,
      data: comment,
    };
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      return {
        success: false as const,
        status: 409,
        message: "You have already reviewed this product",
      };
    }

    throw error;
  }
};

const updateOwn = async (userId: mongoose.Types.ObjectId | string, id: string, data: Partial<z.output<typeof createCommentSchema>>) => {
  const comment = await Comment.findOne({
    _id: id,
    user: userId,
    deletedAt: null,
  });

  if (!comment) {
    return {
      success: false as const,
      status: 404,
      message: "Comment not found",
    };
  }

  if (comment.status !== "pending") {
    return {
      success: false as const,
      status: 409,
      message: "Only pending comments can be edited",
    };
  }

  Object.assign(comment, data, {
    editedAt: new Date(),
  });

  const updatedComment = await comment.save();

  return {
    success: true as const,
    data: updatedComment,
  };
};

const deleteOwn = async (userId: mongoose.Types.ObjectId | string, id: string) => {
  const comment = await Comment.findOneAndUpdate(
    {
      _id: id,
      user: userId,
      deletedAt: null,
    },
    {
      status: "deleted",
      deletedAt: new Date(),
      body: "[deleted]",
    },
    {
      returnDocument: "after",
    }
  );

  if (!comment) {
    return {
      success: false as const,
      status: 404,
      message: "Comment not found",
    };
  }

  return {
    success: true as const,
    data: comment,
  };
};

export { getMine, create, updateOwn, deleteOwn };
