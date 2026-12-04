import Comment from "@/model/comment";
import Product from "@/model/product";
import { paginate } from "@/utils/paginate";
import { listLimit } from "@/utils/listQuery";
import { isValidObjectId } from "mongoose";

const PUBLIC_USER_FIELDS = "_id name username profilePicture";

const getByProduct = async (product, query = {}) => {
  if (!isValidObjectId(product)) {
    return {
      success: false,
      status: 400,
      message: "Invalid product",
    };
  }

  const filters = {
    product,
    parentId: null,
    status: "approved",
    deletedAt: null,
  };

  const parents = await paginate(Comment, {
    limit: listLimit(query, 10, 50),
    cursor: query.cursor,
    filters,
    populate: {
      path: "user",
      select: PUBLIC_USER_FIELDS,
    },
    sort: { _id: -1 },
  });

  const parentIds = parents.data.map((p) => p._id);

  const replies = parentIds.length
    ? await Comment.find({
        product,
        parentId: { $in: parentIds },
        status: "approved",
        deletedAt: null,
      })
        .sort({ createdAt: 1 })
        .populate("user", PUBLIC_USER_FIELDS)
        .lean()
    : [];

  const byParent = new Map();

  for (const reply of replies) {
    const parentId = String(reply.parentId);

    if (!byParent.has(parentId)) {
      byParent.set(parentId, []);
    }

    byParent.get(parentId).push(reply);
  }

  const data = parents.data.map((parent) => ({
    ...parent,
    replies: byParent.get(String(parent._id)) || [],
  }));

  return {
    success: true,
    data,
    pagination: parents.pagination,
  };
};

const countByProduct = async (product) => {
  if (!isValidObjectId(product)) {
    return 0;
  }

  return Comment.countDocuments({
    product,
    parentId: null,
    status: "approved",
    deletedAt: null,
  });
};

const getLatestVerifiedReviews = () =>
  Comment.aggregate([
    {
      $match: {
        parentId: null,
        status: "approved",
        deletedAt: null,
        verifiedPurchase: true,
        rating: { $gte: 1, $lte: 5 },
      },
    },
    { $sort: { _id: -1 } },
    {
      $lookup: {
        from: Product.collection.name,
        localField: "product",
        foreignField: "_id",
        pipeline: [{ $match: { status: "active" } }, { $project: { title: 1 } }],
        as: "product",
      },
    },
    { $unwind: "$product" },
    { $limit: 3 },
    { $project: { body: 1, rating: 1, product: 1 } },
  ]);

const commentService = {
  getByProduct,
  countByProduct,
  getLatestVerifiedReviews,
};

export default commentService;
