import Notification from "@/model/notification";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";
import { isValidObjectId, type Types } from "mongoose";

const getAll = async (userId: string | Types.ObjectId, query: ListQuery = {}) => {
  const result = await paginate(Notification, {
    limit: listLimit(query),
    cursor: query.cursor || null,
    filters: buildListQuery(query, { base: { user: userId } }),
    sort: { _id: -1 },
  });

  return { success: true as const, ...result };
};

const get = async (id: string, ownerId: string | Types.ObjectId) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid id",
    };
  }

  const notification = await Notification.findOne({
    _id: id,
    user: ownerId,
  }).lean();

  if (!notification) {
    return {
      success: false as const,
      status: 404,
      message: "Notification not found",
    };
  }

  return {
    success: true as const,
    data: notification,
  };
};

const markSeen = async (id: string, ownerId: string | Types.ObjectId) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid id",
    };
  }

  const updated = await Notification.findOneAndUpdate(
    {
      _id: id,
      user: ownerId,
    },
    {
      $set: {
        see: 1,
      },
    },
    {
      returnDocument: "after",
      runValidators: true,
    }
  );

  if (!updated) {
    return {
      success: false as const,
      status: 404,
      message: "Notification not found",
    };
  }

  return {
    success: true as const,
    data: updated,
  };
};

const remove = async (id: string, ownerId: string | Types.ObjectId) => {
  if (!isValidObjectId(id)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid id",
    };
  }

  const deleted = await Notification.findOneAndDelete({
    _id: id,
    user: ownerId,
  });

  if (!deleted) {
    return {
      success: false as const,
      status: 404,
      message: "Notification not found",
    };
  }

  return {
    success: true as const,
  };
};

export { getAll, get, markSeen, remove };
