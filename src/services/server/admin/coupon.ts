import mongoose from "mongoose";
import type { z } from "zod";
import type { createCouponSchema, updateCouponSchema } from "@/validators/coupon";
import Coupon from "@/model/coupon";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";

const getCoupons = async (query: ListQuery = {}) => {
  const filters: Record<string, unknown> = {};

  if (query.isActive !== undefined && query.isActive !== "all") {
    filters.isActive = query.isActive === "true";
  }
  if (query.type && query.type !== "all") {
    filters.type = query.type;
  }

  return paginate(Coupon, {
    limit: listLimit(query),
    cursor: query.cursor || null,
    filters: {
      ...buildListQuery({ ...query, q: query.q ?? query.search }, { search: ["code"] }),
      ...filters,
    },
    sort: { _id: -1 },
  });
};

const getCouponById = async (id: string) => {
  const coupon = await Coupon.findById(id);

  if (!coupon) {
    return {
      success: false as const,
      status: 404,
      message: "Coupon not found",
    };
  }

  return {
    success: true as const,
    data: coupon,
  };
};

const createCoupon = async (data: z.output<typeof createCouponSchema>) => {
  const code = String(data.code).trim().toUpperCase();

  const existing = await Coupon.findOne({ code });

  if (existing) {
    return {
      success: false as const,
      status: 409,
      message: "Coupon code already exists",
    };
  }

  try {
    const coupon = await Coupon.create({
      ...data,
      code,
    });

    return {
      success: true as const,
      data: coupon,
    };
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      return {
        success: false as const,
        status: 409,
        message: "Coupon code already exists",
      };
    }

    throw err;
  }
};

const updateCoupon = async (id: string, data: z.output<typeof updateCouponSchema>) => {
  const current = await Coupon.findById(id).select("startsAt expiresAt usedCount").lean();

  if (!current) {
    return {
      success: false as const,
      status: 404,
      message: "Coupon not found",
    };
  }

  const startsAt = data.startsAt !== undefined ? data.startsAt : current.startsAt;

  const expiresAt = data.expiresAt !== undefined ? data.expiresAt : current.expiresAt;

  if (startsAt && expiresAt && new Date(expiresAt) <= new Date(startsAt)) {
    return {
      success: false as const,
      status: 400,
      message: "expiresAt must be later than startsAt",
    };
  }

  if (data.usageLimit != null && data.usageLimit < (current.usedCount || 0)) {
    return {
      success: false as const,
      status: 400,
      message: `usageLimit can't be below the ${current.usedCount || 0} uses already made`,
    };
  }

  try {
    const coupon = await Coupon.findByIdAndUpdate(id, data, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!coupon) {
      return {
        success: false as const,
        status: 404,
        message: "Coupon not found",
      };
    }

    return {
      success: true as const,
      data: coupon,
    };
  } catch (err) {
    if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) {
      return {
        success: false as const,
        status: 409,
        message: "Coupon code already exists",
      };
    }

    throw err;
  }
};

const deleteCoupon = async (id: string) => {
  const coupon = await Coupon.findByIdAndDelete(id);

  if (!coupon) {
    return {
      success: false as const,
      status: 404,
      message: "Coupon not found",
    };
  }

  return {
    success: true as const,
  };
};

export { getCoupons, getCouponById, createCoupon, updateCoupon, deleteCoupon };
