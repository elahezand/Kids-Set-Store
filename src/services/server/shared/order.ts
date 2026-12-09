import { Types } from "mongoose";
import type { ClientSession } from "mongoose";
import type { EntityId } from "@/utils/helper";
import Order, { type OrderDocument } from "@/model/order";
import User from "@/model/user";
import WalletTransaction from "@/model/walletTransaction";
import Product from "@/model/product";
import Coupon from "@/model/coupon";
import { refundToWallet } from "@/services/server/shared/wallet";
import { escapeRegex } from "@/utils/productFilters";
import AppError from "@/utils/AppError";
import logger from "@/utils/logger";
import { round2, formatMoney } from "@/utils/pricing";
import { notifyUser, NOTIFY_LINKS } from "@/utils/notify";
const claimItem = (orderId: EntityId, itemId: EntityId, from: boolean, session?: ClientSession) =>
  Order.updateOne(
    { _id: orderId, items: { $elemMatch: { _id: itemId, stockReserved: from ? true : { $ne: true } } } },
    { $set: { "items.$.stockReserved": !from } },
    { session }
  );

const releaseStock = async (order: OrderDocument, session?: ClientSession) => {
  for (const item of order.items) {
    if (!item.stockReserved) continue;

    const released = await claimItem(order._id, item._id, true, session);
    item.stockReserved = false;
    if (!released.modifiedCount) continue;

    if (item.variantId) {
      await Product.updateOne(
        { _id: item.productId },
        { $inc: { "metrics.sold": -item.quantity, "variants.$[elem].stock": item.quantity } },
        { session, arrayFilters: [{ "elem._id": new Types.ObjectId(item.variantId) }] }
      );
    } else {
      await Product.updateOne({ _id: item.productId }, { $inc: { "metrics.sold": -item.quantity } }, { session });
    }
  }
};

const reserveStock = async (order: OrderDocument, session?: ClientSession) => {
  for (const item of order.items) {
    if (item.stockReserved) continue;

    const claim = await claimItem(order._id, item._id, false, session);
    if (!claim.modifiedCount) continue;
    item.stockReserved = true;

    if (!item.variantId) {
      await Product.updateOne({ _id: item.productId }, { $inc: { "metrics.sold": item.quantity } }, { session });
      continue;
    }

    const taken = await Product.updateOne(
      {
        _id: item.productId,
        variants: { $elemMatch: { _id: item.variantId, stock: { $gte: item.quantity } } },
      },
      { $inc: { "metrics.sold": item.quantity, "variants.$[elem].stock": -item.quantity } },
      { session, arrayFilters: [{ "elem._id": new Types.ObjectId(item.variantId) }] }
    );

    if (!taken.modifiedCount) {
      if (session) return item;
      await claimItem(order._id, item._id, true);
      item.stockReserved = false;
      await releaseStock(order);
      return item;
    }
  }
  return null;
};

const finalizeOrder = async (order: OrderDocument) => {
  if (order.coupon?.couponId && !order.couponCounted) {
    const claim = await Order.updateOne(
      { _id: order._id, couponCounted: { $ne: true } },
      { $set: { couponCounted: true } }
    );
    if (claim.modifiedCount) {
      await Coupon.updateOne({ _id: order.coupon.couponId }, { $inc: { usedCount: 1 } });
    }
    order.couponCounted = true;
  }

  for (const item of order.items) {
    if (item.stockReserved) continue;

    const claim = await claimItem(order._id, item._id, false);
    item.stockReserved = true;
    if (!claim.modifiedCount) continue;

    if (item.variantId) {
      const result = await Product.updateOne(
        {
          _id: item.productId,
          variants: { $elemMatch: { _id: item.variantId, stock: { $gte: item.quantity } } },
        },
        {
          $inc: {
            "metrics.sold": item.quantity,
            "variants.$[elem].stock": -item.quantity,
          },
        },
        { arrayFilters: [{ "elem._id": new Types.ObjectId(item.variantId) }] }
      );

      if (result.modifiedCount === 0) {
        logger.error(
          `[order ${order._id}] stock update FAILED for product ${item.productId}, variantId: ${item.variantId}, qty: ${item.quantity} - needs manual review/refund.`
        );
      }
    } else {
      await Product.updateOne({ _id: item.productId }, { $inc: { "metrics.sold": item.quantity } });
    }
  }

  if (order.status === "created") order.status = "processing";
  await order.save();
};

const revertOrder = async (order: OrderDocument) => {
  if (order.revertedAt) return;

  const claim = await Order.updateOne({ _id: order._id, revertedAt: null }, { $set: { revertedAt: new Date() } });
  if (!claim.modifiedCount) return;
  order.revertedAt = new Date();

  await releaseStock(order);

  if (order.coupon?.couponId && order.couponCounted) {
    const released = await Order.updateOne({ _id: order._id, couponCounted: true }, { $set: { couponCounted: false } });
    if (released.modifiedCount) {
      await Coupon.updateOne({ _id: order.coupon.couponId }, { $inc: { usedCount: -1 } });
    }
    order.couponCounted = false;
  }

  const walletUsed = order.pricing.walletUsed || 0;
  const gatewayPaid = order.paymentStatus === "paid" ? order.pricing.total : 0;
  const refund = round2(gatewayPaid + walletUsed);

  if (refund > 0) {
    const given = await refundToWallet(order.user, order._id, refund, "order cancelled");
    if (given > 0) {
      if (order.paymentStatus === "paid") order.paymentStatus = "refunded";
      order.refundedAt = new Date();
      order.refundAmount = given;
    }
  }

  if (order.paymentStatus === "pending") order.paymentStatus = "failed";

  await order.save();

  const shortId = String(order._id).slice(-6).toUpperCase();
  const amount = Number(order.refundAmount || 0);
  await notifyUser(
    order.user,
    amount > 0
      ? `Your order #${shortId} was cancelled. ${formatMoney(amount)} was refunded to your wallet.`
      : `Your order #${shortId} was cancelled.`,
    { type: "order_status", link: NOTIFY_LINKS.userOrders }
  );
};

export async function cancelOrderTransaction(id: EntityId, { user, actor, reason, itemId }: { user?: EntityId; actor?: "user" | "admin" | "system"; reason?: string; itemId?: EntityId } = {}) {
  const result = await Order.db.transaction(async (session) => {
    const order = await Order.findOne({ _id: id, ...(user ? { user } : {}) }).session(session);
    if (!order) throw new AppError(404, "Order not found");
    if (order.status === "cancelled") return { order, changed: false };
    if (["shipped", "delivered", "completed"].includes(order.status)) {
      throw new AppError(409, "This order cannot be cancelled after shipping");
    }
    if (itemId) {
      const active = (order.items as OrderDocument["items"]).filter((item) => !item.isCanceled);
      if (!active.some((item) => String(item._id) === String(itemId))) throw new AppError(404, "Order item not found");
      if (active.length !== 1) throw new AppError(409, "Partial cancellation is unavailable for online orders");
      active[0].isCanceled = true;
      active[0].canceledAt = new Date();
    }
    if (actor !== "system" && ["starting", "unknown"].includes(order.gatewayState)) {
      throw new AppError(409, "Payment requires reconciliation before cancellation");
    }
    if (order.verifyLockedUntil && order.verifyLockedUntil > new Date()) throw new AppError(409, "Payment is being checked");
    if (order.paymentStatus !== "paid" && order.finalizedAt && Date.now() - order.finalizedAt.getTime() < 120_000 && order.paymentMethod !== "cash") {
      throw new AppError(409, "Payment is being checked");
    }

    await releaseStock(order, session);
    const couponId = order.couponId ?? order.coupon?.couponId;
    if (order.couponCounted && couponId) {
      await Coupon.updateOne({ _id: couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
      order.couponCounted = false;
    }

    const paid = order.paymentStatus === "paid";
    const refund = round2((order.pricing.walletUsed ?? 0) + (paid && order.paymentMethod !== "cash" ? order.pricing.total : 0));
    if (refund > 0) {
      await WalletTransaction.create([{ user: order.user, order: order._id, type: "refund", amount: refund, note: reason }], { session });
      const credited = await User.updateOne({ _id: order.user }, { $inc: { "wallet.balance": refund } }, { session });
      if (!credited.matchedCount) throw new AppError(409, "Refund account no longer exists");
      order.refundAmount = refund;
      order.refundedAt = new Date();
      order.refundStatus = "refunded";
      order.refundDestination = "wallet";
    }

    order.status = "cancelled";
    order.canceledAt = new Date();
    order.canceledBy = actor;
    order.cancelReason = reason ?? null;
    order.revertedAt = order.canceledAt;
    order.paymentStatus = paid ? refund > 0 ? "refunded" : "paid" : "failed";
    order.$locals.statusActor = actor;
    order.$locals.skipStatusNotify = true;
    await order.save({ session });
    return { order, changed: true };
  });
  result.order.$session(null);
  if (result.changed) {
    await notifyUser(result.order.user, "Your order was cancelled.", { type: "order_status", link: NOTIFY_LINKS.userOrders });
  }
  return result.order;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const AUTO_COMPLETE_DAYS = Number(process.env.ORDER_AUTO_COMPLETE_DAYS || 7);
const AFTER_ETA_DAYS = Number(process.env.ORDER_AUTO_COMPLETE_AFTER_ETA_DAYS || 3);

const completeDeliveredOrder = async (order: OrderDocument, { auto = false, buyer = false } = {}) => {
  const now = new Date();
  const updated = await Order.findOneAndUpdate(
    {
      _id: order._id,
      status: "shipped",
      ...(auto && { paymentStatus: "paid", ...pastDueQuery(now.getTime()) }),
      ...(buyer && { user: order.user }),
    },
    {
      $set: {
        status: "completed",
        isDelivered: true,
        deliveredAt: order.deliveredAt ?? now,
        ...(buyer && { buyerConfirmedAt: now }),
        ...(auto && { autoCompletedAt: now }),
        ...(order.paymentMethod === "cash" && { paymentStatus: "paid" }),
      },
      $push: { statusHistory: { status: "completed", by: buyer ? "user" : auto ? "system" : "admin", at: now } },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw new AppError(409, "Only eligible shipped orders can be completed");
  order.init(updated.toObject());
};

const pastDueQuery = (now = Date.now()) => ({
  $or: [
    { expectedDeliveryAt: { $ne: null, $lte: new Date(now - AFTER_ETA_DAYS * DAY_MS) } },
    { expectedDeliveryAt: null, shippedAt: { $ne: null, $lte: new Date(now - AUTO_COMPLETE_DAYS * DAY_MS) } },
  ],
});

const pastDueAt = (order: Pick<OrderDocument, "expectedDeliveryAt" | "shippedAt">) => {
  if (order.expectedDeliveryAt) return new Date(new Date(order.expectedDeliveryAt).getTime() + AFTER_ETA_DAYS * DAY_MS);
  if (order.shippedAt) return new Date(new Date(order.shippedAt).getTime() + AUTO_COMPLETE_DAYS * DAY_MS);
  return null;
};

const isPastDue = (order: Parameters<typeof pastDueAt>[0], now = Date.now()) => {
  const due = pastDueAt(order);
  return Boolean(due && due.getTime() <= now);
};

const autoCompleteShippedOrders = async () => {
  const orders = await Order.find({
    status: "shipped",
    paymentStatus: "paid",
    autoCompletedAt: null,
    ...pastDueQuery(),
  }).limit(200);

  let completed = 0;

  for (const order of orders) {
    try {
      await completeDeliveredOrder(order, { auto: true });
      completed++;
      logger.info(`[order ${order._id}] auto-completed (buyer did not confirm delivery)`);
    } catch (err) {
      logger.error(`[order ${order._id}] auto-complete failed: ${(err instanceof Error ? err.message : String(err)) || err}`);
    }
  }

  return completed;
};

const markOrderShipped = (order: OrderDocument, trackingCode: string, estimatedDeliveryAt: Date | null = null) => {
  order.trackingCode = trackingCode;
  order.shippedAt = new Date();
  order.expectedDeliveryAt = estimatedDeliveryAt || null;
  order.status = "shipped";
};

const setOrderDeliveryEstimate = (order: OrderDocument, estimatedDeliveryAt: Date | null) => {
  if (order.status !== "shipped") {
    throw new AppError(400, "Only a shipped order can get a new delivery time");
  }
  order.expectedDeliveryAt = estimatedDeliveryAt;
};

const buildOrderIdSearchExpr = (q: unknown) => {
  if (!q || !String(q).trim()) return null;
  return {
    $regexMatch: {
      input: { $toString: "$_id" },
      regex: escapeRegex(String(q).trim()),
      options: "i",
    },
  };
};

export {
  pastDueQuery,
  pastDueAt,
  isPastDue,
  completeDeliveredOrder,
  autoCompleteShippedOrders,
  revertOrder,
  buildOrderIdSearchExpr,
  finalizeOrder,
  reserveStock,
  releaseStock,
  markOrderShipped,
  setOrderDeliveryEstimate,
};
