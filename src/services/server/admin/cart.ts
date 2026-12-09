import Cart from "@/model/cart";
import { paginateList, type ListQuery } from "@/utils/listQuery";

import { buildCartView } from "@/services/server/shared/cart";

const getAdminCarts = async (query: ListQuery = {}) =>
  paginateList(Cart, query, {
    defaultLimit: 15,
    sort: { updatedAt: -1 },
    dateField: "updatedAt",
    statuses: ["active", "abandoned", "converted"],
    ids: { user: "user" },
    populate: [
      { path: "user", select: "username phone email" },
      { path: "items.productId", select: "title images" },
    ],
  });

const getCartById = async (id: string) => {
  const cart = await Cart.findById(id).populate("user", "username email phone");

  if (!cart) {
    return {
      success: false as const,
      status: 404,
      message: "Cart not found",
    };
  }

  const data = await buildCartView(cart, {
    prune: false,
  });

  return {
    success: true as const,
    data,
  };
};

const deleteCart = async (id: string) => {
  const cart = await Cart.findByIdAndDelete(id);

  if (!cart) {
    return {
      success: false as const,
      status: 404,
      message: "Cart not found",
    };
  }

  return {
    success: true as const,
  };
};

export { getAdminCarts, getCartById, deleteCart };
