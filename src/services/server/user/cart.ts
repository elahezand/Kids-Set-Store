import Coupon from "@/model/coupon";
import type { CartItem, EntityId } from "@/utils/helper";
import Cart from "@/model/cart";

import { mergeCartItems, calculateCartTotals, itemKey } from "@/utils/helper";

import { toStoredItem, getCouponProblemForUser, buildCartView, preserveCartLines, cartRevisionFilter, unlockedCart } from "@/services/server/shared/cart";

type ActiveCart = Parameters<typeof buildCartView>[0] & { lockedUntil?: Date | null; init: (data: object) => unknown };
type CartUpdate = { items?: CartItem[]; syncItems?: CartItem[]; quantityChange?: { itemId: EntityId; quantity: number }; removeCoupon?: boolean; couponCode?: string };

const findUsableCoupon = async (code: string, userId: EntityId, items: CartItem[]) => {
  const couponDoc = await Coupon.findOne({
    code: String(code).trim().toUpperCase(),
  });

  const { pricing } = await calculateCartTotals(items, null, 0);
  const problem = await getCouponProblemForUser(couponDoc, userId, pricing.subtotal);

  if (problem) {
    return {
      success: false as const,
      status: couponDoc ? 400 : 404,
      message: problem,
    };
  }

  return { success: true as const, data: couponDoc };
};

const getOrCreateActiveCart = async (userId: EntityId): Promise<ActiveCart> => {
  try {
    return await Cart.findOneAndUpdate(
      { user: userId, status: "active" },
      {
        $setOnInsert: {
          user: userId,
          items: [],
          status: "active",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after", upsert: true, timestamps: false }
    );
  } catch (err) {
    if (typeof err === "object" && err !== null && "code" in err && err.code === 11000) {
      const existing = await Cart.findOne({ user: userId, status: "active" });
      if (existing) return existing;
    }

    throw err;
  }
};

const saveActiveCart = async (cart: ActiveCart) => {
  const updated = await Cart.findOneAndUpdate(
    { _id: cart._id, status: "active", revision: cartRevisionFilter(cart.revision), ...unlockedCart() },
    { $set: { items: cart.items.map(toStoredItem), coupon: cart.coupon, discountCode: cart.discountCode }, $inc: { revision: 1 } },
    { returnDocument: "after" }
  );
  if (!updated) return false;
  cart.init(updated.toObject());
  return true;
};

const getUserCart = async (userId: EntityId) => {
  const cart = await getOrCreateActiveCart(userId);

  return await buildCartView(cart);
};

const addToCart = async (userId: EntityId, rawItems: CartItem[]) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return {
      success: false as const,
      status: 400,
      message: "Items are required",
    };
  }

  const cart = await getOrCreateActiveCart(userId);

  const mergedItems = mergeCartItems(
    cart.items.map((item) => item.toObject?.() ?? item),
    rawItems
  );

  const totals = await calculateCartTotals(mergedItems, null, 0);

  const resultKeys = new Set(totals.items.map((item) => itemKey(item)));

  const droppedRequested = rawItems.filter((item) => !resultKeys.has(itemKey(item)));

  if (droppedRequested.length > 0) {
    return {
      success: false as const,
      status: 400,
      message: "Some items could not be added to the cart.",
      details: totals.skippedItems,
    };
  }

  cart.items = preserveCartLines(cart, totals.items);

  if (!(await saveActiveCart(cart))) {
    return { success: false as const, status: 409, message: "Your cart changed. Try again." };
  }

  return {
    success: true as const,
    data: await buildCartView(cart, {
      prune: false,
    }),
  };
};

const matchesItem = (item: CartItem, itemId: EntityId) => String(item.variantId ?? item.productId) === String(itemId);

const removeFromCart = async (userId: EntityId, itemId: EntityId) => {
  const cart = await getOrCreateActiveCart(userId);

  const beforeCount = cart.items.length;

  cart.items = cart.items.filter((item) => !matchesItem(item, itemId));

  if (cart.items.length === beforeCount) {
    return {
      success: false as const,
      status: 404,
      message: "Cart item not found",
    };
  }

  if (!(await saveActiveCart(cart))) {
    return { success: false as const, status: 409, message: "Your cart changed. Try again." };
  }

  return {
    success: true as const,
    data: await buildCartView(cart),
  };
};

const updateCart = async (userId: EntityId, data: CartUpdate) => {
  const cart = await getOrCreateActiveCart(userId);

  if (data.quantityChange) {
    const { itemId, quantity } = data.quantityChange;
    if (!cart.items.some((item) => matchesItem(item, itemId))) {
      return { success: false as const, status: 404, message: "Cart item not found" };
    }

    data = {
      items: cart.items.map((item) => ({
        ...toStoredItem(item),
        quantity: matchesItem(item, itemId) ? quantity : item.quantity,
      })),
    };
  }

  if (data.syncItems) {
    const merged = new Map<string, CartItem>(cart.items.map((item) => [itemKey(item), toStoredItem(item)]));
    for (const item of data.syncItems) {
      const key = itemKey(item);
      merged.set(key, { ...merged.get(key), ...item });
    }
    data = { items: [...merged.values()] };
  }

  if (data.items) {
    const totals = await calculateCartTotals(data.items, null, 0);

    if (totals.skippedItems.length > 0) {
      return {
        success: false as const,
        status: 400,
        message: "Some items in your cart are no longer available and could not be kept.",
        details: totals.skippedItems,
      };
    }

    cart.items = preserveCartLines(cart, totals.items);
  }

  if (data.removeCoupon) {
    cart.coupon = null;
    cart.discountCode = null;
  } else if (data.couponCode) {
    const result = await findUsableCoupon(data.couponCode, userId, cart.items);

    if (!result.success) {
      return result;
    }

    cart.coupon = null;
    cart.discountCode = result.data.code;
  }

  if (!(await saveActiveCart(cart))) {
    return { success: false as const, status: 409, message: "Your cart changed. Try again." };
  }

  return {
    success: true as const,
    data: await buildCartView(cart, {
      prune: false,
    }),
  };
};
const clearCart = async (userId: EntityId) => {
  await Cart.updateOne({ user: userId, status: "active", ...unlockedCart() }, { $set: { items: [], coupon: null, discountCode: null }, $inc: { revision: 1 } });

  return { success: true as const };
};

const sync = (userId: EntityId, items: CartItem[]) => updateCart(userId, { syncItems: items });
const setQuantity = (userId: EntityId, itemId: EntityId, quantity: number) => updateCart(userId, { quantityChange: { itemId, quantity } });
export { getUserCart, addToCart, removeFromCart, updateCart, sync, setQuantity, clearCart };
