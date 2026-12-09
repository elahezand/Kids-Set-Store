import type { ClientSession } from "mongoose";
import Cart from "@/model/cart";
import Coupon from "@/model/coupon";
import Order from "@/model/order";
import { calculateCartTotals, getCouponProblem, itemKey, type CartItem, type CartCoupon, type EntityId } from "@/utils/helper";

type CartRecord = {
  _id: EntityId;
  items: CartItem[];
  revision?: number | null;
  discountCode?: string | null;
  coupon?: EntityId | null;
  toJSON?: () => object;
};
type PricedItem = Awaited<ReturnType<typeof calculateCartTotals>>["items"][number];
type CouponForUser = CartCoupon & { _id: EntityId; perUserLimit?: number | null };

const toStoredItem = (item: CartItem) => ({
  ...(item._id && { _id: item._id }),
  productId: item.productId,
  variantId: item.variantId || null,
  quantity: item.quantity,
});

export const preserveCartLines = (cart: Pick<CartRecord, "items">, items: readonly CartItem[]) => {
  const ids = new Map(cart.items.map((item) => [itemKey(item), item._id]));
  return items.map((item) => toStoredItem({ ...item, _id: ids.get(itemKey(item)) }));
};

const toViewItem = (item: PricedItem, lineId?: EntityId) => ({
  _id: lineId,
  productId: item.productInfo,
  variantId: item.variantId,
  variantSnapshot: item.variantSnapshot,
  quantity: item.quantity,
  price: item.price,
  discount: item.discount,
  finalPrice: item.finalPrice,
});

const getCouponProblemForUser = async (couponDoc: CouponForUser | null | undefined, userId: EntityId, subtotal?: number | null, session?: ClientSession | null) => {
  const problem = getCouponProblem(couponDoc, { subtotal });
  if (problem) return problem;

  if (couponDoc?.perUserLimit != null) {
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

export const cartRevisionFilter = (revision?: number | null) => revision ? revision : { $in: [null, 0] };

export const findCartCoupon = (cart: Pick<CartRecord, "coupon" | "discountCode">, session?: ClientSession | null) => {
  if (cart.discountCode) return Coupon.findOne({ code: cart.discountCode }).session(session ?? null);
  return cart.coupon ? Coupon.findById(cart.coupon).session(session ?? null) : null;
};

const buildCartView = async (cart: CartRecord, { prune = true } = {}) => {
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
