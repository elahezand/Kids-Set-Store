import type { Types } from "mongoose";
import User from "@/model/user";
import WalletTransaction from "@/model/walletTransaction";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";

const getMyWallet = async (userId: string | Types.ObjectId, query: ListQuery = {}) => {
  const user = await User.findById(userId).select("wallet").lean();

  if (!user) {
    return {
      success: false as const,
      status: 404,
      message: "User not found",
    };
  }

  const result = await paginate(WalletTransaction, {
    limit: listLimit(query),
    cursor: query.cursor || null,
    filters: buildListQuery(query, { base: { user: userId }, statuses: ["spend", "refund"], statusField: "type" }),
    populate: [
      {
        path: "order",
        select: "_id status paymentStatus pricing createdAt",
      },
    ],
    sort: { _id: -1 },
  });

  const totals = await WalletTransaction.aggregate<{ _id: "refund" | "spend"; total: number }>([
    {
      $match: {
        user: user._id,
      },
    },
    {
      $group: {
        _id: "$type",
        total: {
          $sum: "$amount",
        },
      },
    },
  ]);

  const sum = (type: "refund" | "spend") => totals.find((item) => item._id === type)?.total || 0;

  return {
    success: true as const,
    data: result.data,
    pagination: result.pagination,
    meta: {
      balance: user.wallet?.balance || 0,
      totals: {
        refunded: sum("refund"),
        spent: sum("spend"),
      },
    },
  };
};

export { getMyWallet };
