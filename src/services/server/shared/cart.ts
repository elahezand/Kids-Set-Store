// @ts-nocheck -- Legacy JavaScript; strict types pending.
import Cart from "@/model/cart";
import Coupon from "@/model/coupon";
import Order from "@/model/order";
import { calculateCartTotals, getCouponProblem, itemKey } from "@/utils/helper";

const toStoredItem = (item) => ({
  ...(item._id && { _id: item._id }),
  productId: item.productId,
  variantId: item.variantId || null,
  quantity: item.quantity,
});

export const preserveCartLines = (cart, items) => {
  const ids = new Map(cart.items.map((item) => [itemKey(item), item._id]));
  return items.map((item) => toStoredItem({ ...item, _id: ids.get(itemKey(item)) }));
};

const toViewItem = (item, lineId) => ({
  _id: lineId,
  productId: item.productInfo,
  variantId: item.variantId,
  variantSnapshot: item.variantSnapshot,
  quantity: item.quantity,
  price: item.price,
  discount: item.discount,
  finalPrice: item.finalPrice,
});

const getCouponProblemForUser = async (couponDoc, userId, subtotal, session) => {
  const problem = getCouponProblem(couponDoc, { subtotal });
  if (problem) return problem;

  if (couponDoc.perUserLimit != null) {
    const used = await Order.countDocuments({
      user: userId,
      "coupon.couponId": couponDoc._id,
      status: { $ne: "cancelled" },
    }).session(session ?? null);
    if (used >= couponDoc.perUserLimit) return "You have already used this coupon";
  }

  return null;
};

export const unlockedCart = (now = new Date()) => ({
  $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
});

export const cartRevisionFilter = (revision) => revision ? revision : { $in: [null, 0] };

export const findCartCoupon = (cart, session) => {
  if (cart.discountCode) return Coupon.findOne({ code: cart.discountCode }).session(session ?? null);
  return cart.coupon ? Coupon.findById(cart.coupon).session(session ?? null) : null;
};

const buildCartView = async (cart, { prune = true } = {}) => {
  let couponDoc = await findCartCoupon(cart);

  let couponRemoved = null;

  if ((cart.discountCode || cart.coupon) && getCouponProblem(couponDoc)) {
    couponRemoved = getCouponProblem(couponDoc);
    couponDoc = null;
  }

  const totals = await calculateCartTotals(cart.items, couponDoc);

  if (prune && (totals.skippedItems.length > 0 || couponRemoved)) {
    cart.items = preserveCartLines(cart, totals.items);

    if (couponRemoved) {
      cart.coupon = null;
      cart.discountCode = null;
    }

    const updated = await Cart.findOneAndUpdate(
      { _id: cart._id, status: "active", revision: cartRevisionFilter(cart.revision), ...unlockedCart() },
      { $set: { items: cart.items.map(toStoredItem), coupon: cart.coupon, discountCode: cart.discountCode }, $inc: { revision: 1 } },
      { returnDocument: "after" }
    );
    if (updated) cart = updated;
  }

  const base = typeof cart.toJSON === "function" ? cart.toJSON() : { ...cart };

  const lineIds = new Map(cart.items.map((item) => [itemKey(item), item._id]));
  return {
    ...base,
    cartId: String(cart._id),
    cartRevision: cart.revision ?? 0,
    items: totals.items.map((item) => toViewItem(item, lineIds.get(itemKey(item)))),
    coupon: couponDoc
      ? {
          _id: couponDoc._id,
          code: couponDoc.code,
        }
      : null,
    pricing: totals.pricing,
    removedItems: totals.skippedItems,
    couponRemoved,
  };
};

export { toStoredItem, getCouponProblem, getCouponProblemForUser, buildCartView };

export default {
  toStoredItem,
  getCouponProblem,
  getCouponProblemForUser,
  buildCartView,
};
