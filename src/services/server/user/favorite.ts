import Favorite from "@/model/favorite";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";
import "@/model/product";

const getUserFavorites = async (userId: string | import("mongoose").Types.ObjectId, query: ListQuery = {}) =>
  paginate(Favorite, {
    limit: listLimit(query, 20, 48),
    cursor: query.cursor || null,
    filters: buildListQuery(query, { base: { user: userId } }),
    populate: {
      path: "productId",
      select: "title slug price minPrice images variants status metrics shortIdentifier",
    },
    sort: { _id: -1 },
  });

const removeFavorite = async (userId: string | import("mongoose").Types.ObjectId, productId: string | import("mongoose").Types.ObjectId) => {
  const favorite = await Favorite.findOneAndDelete({
    user: userId,
    productId,
  });

  if (!favorite) {
    return {
      success: false as const,
      status: 404,
      message: "Favorite not found",
    };
  }

  return {
    success: true as const,
  };
};

const toggleFavorite = async (userId: string | import("mongoose").Types.ObjectId, productId: string | import("mongoose").Types.ObjectId) => {
  const favorite = await Favorite.findOne({
    user: userId,
    productId,
  });

  if (favorite) {
    await favorite.deleteOne();

    return {
      success: true as const,
      data: {
        isFavorited: false,
      },
    };
  }

  await Favorite.create({
    user: userId,
    productId,
  });

  return {
    success: true as const,
    data: {
      isFavorited: true,
    },
  };
};

const isFavorited = async (userId: string | import("mongoose").Types.ObjectId, productId: string | import("mongoose").Types.ObjectId) => {
  const exists = await Favorite.exists({
    user: userId,
    productId,
  });

  return {
    success: true as const,
    data: {
      isFavorited: !!exists,
    },
  };
};

const getFavoriteCount = async (userId: string | import("mongoose").Types.ObjectId) => {
  const count = await Favorite.countDocuments({
    user: userId,
  });

  return {
    success: true as const,
    data: {
      count,
    },
  };
};

const FAVORITE_IDS_LIMIT = 1000;

const getFavoriteIds = async (userId: string | import("mongoose").Types.ObjectId) => {
  const favorites = await Favorite.find({ user: userId })
    .sort({ _id: -1 })
    .limit(FAVORITE_IDS_LIMIT)
    .select("productId")
    .lean();

  return {
    success: true as const,
    data: favorites.map((favorite) => String(favorite.productId)),
  };
};

export { getUserFavorites, removeFavorite, toggleFavorite, isFavorited, getFavoriteCount, getFavoriteIds };
