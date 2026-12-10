import type { z } from "zod";
import type { checkoutSchema, checkoutQuoteSchema, onlineShippingAddressSchema } from "@/validators/order";
import type { EntityId } from "@/utils/helper";
import Cart from "@/model/cart";
import Coupon from "@/model/coupon";
import { type ListQuery, listLimit, buildListQuery } from "@/utils/listQuery";
import { paginate } from "@/utils/paginate";
import Order, { type OrderDocument } from "@/model/order";
import User from "@/model/user";

import WalletTransaction from "@/model/walletTransaction";
import AppError from "@/utils/AppError";

import { calculateCartTotals } from "@/utils/helper";
import { cartRevisionFilter, findCartCoupon, getCouponProblemForUser, unlockedCart } from "@/services/server/shared/cart";

import { round2 } from "@/utils/pricing";
import { notifyUser, NOTIFY_LINKS } from "@/utils/notify";
import logger from "@/utils/logger";

import { createPayment, paymentUrl as payUrl, sandboxMinimumRials, toGatewayRials } from "@/services/server/shared/zarinpal";

import {
  buildOrderIdSearchExpr,
  cancelOrderTransaction,
  completeDeliveredOrder,
  reserveStock,
} from "@/services/server/shared/order";

import { isValidObjectId } from "mongoose";

const PAYMENT_WINDOW_MS = Number(process.env.ORDER_ABANDON_MINUTES || 30) * 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const startOrderPayment = async (order: OrderDocument) => {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, gatewayState: { $in: [null, "not-started"] }, status: "created", paymentStatus: "pending" },
    { $set: { gatewayState: "starting", gatewayStartedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!claimed) return { success: false as const, status: 409, message: "This checkout is still in progress." };
  order = claimed;

  let payment;
  try {
    payment = await createPayment(order.amountRials ?? toGatewayRials(order.pricing.total), "Order " + order.orderNumber, order.shippingAddress?.phone);
  } catch (error) {
    if (!(error instanceof Error && "rejected" in error && error.rejected)) {
      await Order.updateOne({ _id: order._id, gatewayState: "starting" }, { $set: { gatewayState: "unknown" } });
      throw new AppError(502, "The payment gateway did not confirm the request.");
    }
  }

  if (!payment?.data?.authority) {
    order.gatewayState = "failed";
    await order.save();
    await cancelOrderTransaction(order._id, { actor: "system", reason: "Payment gateway rejected the request" });
    return { success: false as const, status: 502, message: "Payment init failed" };
  }

  order.gatewayState = "ready";
  const authority: string = payment.data.authority;
  if (!order.payment) order.set("payment", {});
  order.set("payment.authority", authority);
  await order.save();
  return { success: true as const, data: { order, paymentUrl: payUrl(authority) } };
};

const checkout = async (userId: EntityId, shippingAddress: z.output<typeof checkoutSchema>["shippingAddress"] | z.output<typeof onlineShippingAddressSchema>, paymentMethod: z.output<typeof checkoutSchema>["paymentMethod"] | "cash", idempotencyKey: string | null = null, useWallet = false, quote: Partial<Pick<z.output<typeof checkoutQuoteSchema>, "cartId" | "cartRevision" | "expectedTotal" | "expectedWalletCents">> = {}) => {
  if (idempotencyKey) {
    const existing = await Order.findOne({
      user: userId,
      idempotencyKey,
    });

    if (existing?.paymentStatus === "failed" || existing?.status === "cancelled") {
      return { success: false as const, status: 409, message: "This checkout attempt ended. Review your cart and try again." };
    }

    if (existing && !existing.finalizedAt && !existing.payment?.authority) {
      if (existing.amountRials && existing.gatewayState === "not-started") return startOrderPayment(existing);
      return { success: false as const, status: 409, message: "This checkout is still in progress." };
    }

    if (existing) {
      return {
        success: true as const,
        data: {
          order: existing,
          paymentUrl: existing.paymentStatus === "pending" && existing.payment?.authority
            ? payUrl(existing.payment.authority)
            : null,
        },
      };
    }
  }

  const now = new Date();
  const lockedUntil = new Date(now.getTime() + 120_000);
  const cart = await Cart.findOneAndUpdate(
    {
      user: userId,
      status: "active",
      "items.0": { $exists: true },
      ...unlockedCart(now),
      ...(quote.cartId && { _id: quote.cartId, revision: cartRevisionFilter(quote.cartRevision) }),
    },
    {
      $set: {
        lockedUntil,
      },
    },
    {
      returnDocument: "after",
    }
  );

  if (!cart) {
    return {
      success: false as const,
      status: quote.cartId ? 409 : 400,
      message: quote.cartId ? "Your cart changed. Review it before placing the order." : "Cart is empty or is already being checked out",
    };
  }

  const owner = { _id: cart._id, status: "active", lockedUntil, revision: cartRevisionFilter(cart.revision) };

  let order;
  try {
    order = await Order.db.transaction(async (session) => {
      const coupon = await findCartCoupon(cart, session);
      if (cart.coupon || cart.discountCode) {
        const { pricing: base } = await calculateCartTotals(cart.items, null, 0, session);
        const problem = await getCouponProblemForUser(coupon, userId, base.subtotal, session);
        if (problem) throw new AppError(409, problem);
      }

      const totals = await calculateCartTotals(cart.items, coupon, null, session);
      if (totals.skippedItems.length) {
        throw new AppError(409, "Some items are no longer available");
      }
      if (quote.expectedTotal !== undefined && round2(totals.pricing.total) !== round2(quote.expectedTotal)) {
        throw new AppError(409, "Your total changed. Review it before placing the order.");
      }

      const buyer = useWallet ? await User.findById(userId).select("wallet").session(session).lean() : null;
      const walletUsed = buyer ? Math.min(buyer.wallet?.balance ?? 0, totals.pricing.total) : 0;

      if (useWallet && quote.expectedWalletCents !== undefined && Math.round(walletUsed * 100) !== quote.expectedWalletCents) {
        throw new AppError(409, "Your wallet balance changed. Review it before placing the order.");
      }

      const pricing = { ...totals.pricing, walletUsed, total: round2(totals.pricing.total - walletUsed) };
      const paid = pricing.total === 0;
      const online = !paid && paymentMethod !== "cash";
      const amountRials = online ? toGatewayRials(pricing.total) : null;
      if (amountRials !== null && amountRials < sandboxMinimumRials) {
        throw new AppError(422, "Sandbox payments require at least 1,000 rials (100 tomans) after discounts and wallet credit.");
      }
      const created = new Date();
      const converted = await Cart.updateOne(
        { ...owner, lockedUntil: { $eq: lockedUntil, $gt: created } },
        { $set: { status: "converted", lockedUntil: null } },
        { session }
      );
      if (!converted.matchedCount) throw new AppError(409, "Checkout lock expired. Try again.");

      const orderItems = totals.items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId || null,

        quantity: item.quantity,
        price: item.price,
        discount: item.discount || 0,
        finalPrice: item.finalPrice,

        productSnapshot: {
          title: item.productInfo.title,
          image: item.productInfo.images[0] || null,
          slug: item.productInfo.slug,
        },

        variantSnapshot: item.variantSnapshot || {
          attributes: null,
          sku: null,
        },

        estimatedShipBy: new Date(Date.now() + (item.shipsWithinDays ?? 3) * DAY_MS),
      }));

      const [createdOrder] = await Order.insertMany([{
        user: userId,
        items: orderItems,
        discountCode: coupon?.code ?? null,
        couponId: coupon?._id ?? null,
        coupon: coupon ? {
          couponId: coupon._id, code: coupon.code, type: coupon.type,
          amount: coupon.amount, maxDiscount: coupon.maxDiscount ?? null,
        } : null,
        couponCounted: Boolean(coupon),
        pricing,
        shippingAddress: { ...shippingAddress, postalCode: shippingAddress.postalCode || null },
        paymentMethod: paymentMethod === "cash" ? "cash" : "online",
        paymentStatus: paid ? "paid" : "pending",
        payment: { paidAt: paid ? created : null },
        finalizedAt: online ? null : created,
        paymentDeadline: online ? new Date(created.getTime() + PAYMENT_WINDOW_MS) : null,
        amountRials,
        status: online ? "created" : "processing",
        statusHistory: [
          { status: "created", by: "user", at: created },
          ...(!online ? [{ status: "processing", by: "system", at: created }] : []),
        ],
        idempotencyKey,
      }], { session });

      const outOfStock = await reserveStock(createdOrder, session);
      if (outOfStock) throw new AppError(409, "An item just sold out. Review your cart.");

      if (coupon) {
        const claimed = await Coupon.updateOne(
          { _id: coupon._id, $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }] },
          { $inc: { usedCount: 1 } },
          { session }
        );
        if (!claimed.modifiedCount) throw new AppError(409, "Coupon usage limit reached");
      }

      if (walletUsed > 0) {
        const charged = await User.updateOne(
          { _id: userId, "wallet.balance": { $gte: walletUsed } },
          { $inc: { "wallet.balance": -walletUsed } },
          { session }
        );
        if (!charged.modifiedCount) throw new AppError(409, "Your wallet balance changed.");
        await WalletTransaction.create([{ user: userId, order: createdOrder._id, type: "spend", amount: walletUsed }], { session });
      }

      return createdOrder;
    });
  } finally {
    await Cart.updateOne(owner, { $set: { lockedUntil: null } }).catch((error) =>
      logger.error(`[checkout] could not unlock cart ${cart._id}:`, error)
    );
  }

  order.$session(null);
  if (!order.amountRials) return { success: true as const, data: { order, paymentUrl: null } };
  return startOrderPayment(order);
};

const getMyOrders = async (userId: EntityId, query: ListQuery = {}) => {
  const searchExpr = buildOrderIdSearchExpr(query.q);

  return paginate(Order, {
    limit: listLimit(query, 20, 50),
    cursor: query.cursor || null,
    filters: {
      ...buildListQuery(query, {
        base: { user: userId },
        statuses: ["created", "processing", "shipped", "completed", "cancelled"],
      }),
      ...(searchExpr ? { $expr: searchExpr } : {}),
    },
    sort: { _id: -1 },
  });
};

const getOrderById = async (orderId: EntityId, userId: EntityId) => {
  if (!isValidObjectId(orderId)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid order id",
    };
  }

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    return {
      success: false as const,
      status: 404,
      message: "Order not found",
    };
  }

  return {
    success: true as const,
    data: order,
  };
};

const OWNER_UPDATABLE_FIELDS = ["shippingAddress"] as const;

const updateOrderByOwner = async (orderId: EntityId, userId: EntityId, data: { shippingAddress?: Partial<z.output<typeof checkoutSchema>["shippingAddress"]> }) => {
  if (!isValidObjectId(orderId)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid order id",
    };
  }

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    return {
      success: false as const,
      status: 404,
      message: "Order not found",
    };
  }

  if (["shipped", "completed", "cancelled"].includes(order.status)) {
    return {
      success: false as const,
      status: 400,
      message: "Order can no longer be modified",
    };
  }

  for (const field of OWNER_UPDATABLE_FIELDS) {
    if (data[field] !== undefined) {
      order[field] = {
        ...order[field]?.toObject?.(),
        ...data[field],
      };
    }
  }

  const updatedOrder = await order.save();

  return {
    success: true as const,
    data: updatedOrder,
  };
};

const cancelOrder = async (orderId: EntityId, userId: EntityId, reason?: string) => {
  if (!isValidObjectId(orderId)) return { success: false as const, status: 400, message: "Invalid order id" };
  const order = await cancelOrderTransaction(orderId, { user: userId, actor: "user", reason });
  return { success: true as const, data: order };
};

const confirmDelivery = async (orderId: EntityId, userId: EntityId) => {
  if (!isValidObjectId(orderId)) {
    return {
      success: false as const,
      status: 400,
      message: "Invalid order id",
    };
  }

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) {
    return {
      success: false as const,
      status: 404,
      message: "Order not found",
    };
  }

  if (order.status !== "shipped") {
    return {
      success: false as const,
      status: 409,
      message: `Order can only be confirmed as received from "shipped" status (currently "${order.status}")`,
    };
  }

  if (order.paymentMethod === "cash" && order.paymentStatus !== "paid") {
    if (order.isDelivered) {
      return {
        success: false as const,
        status: 409,
        message: "You already confirmed this order - it completes once the payment is confirmed",
      };
    }

    order.isDelivered = true;
    order.deliveredAt = new Date();
    await order.save();

    const admins = await User.find({ role: "ADMIN" }).select("_id").lean();
    const shortId = String(order._id).slice(-6).toUpperCase();
    for (const admin of admins) {
      await notifyUser(
        admin._id,
        `Cash order #${shortId}: the customer confirmed receipt - check the courier handed over the money, then press "Cash received"`,
        { type: "cod_received", link: NOTIFY_LINKS.adminOrders }
      );
    }

    return {
      success: true as const,
      message: "Thanks! The order completes once your cash payment is confirmed.",
      data: order,
    };
  }

  await completeDeliveredOrder(order, { buyer: true });

  return {
    success: true as const,
    message: "Thanks! Your order is marked as completed.",
    data: order,
  };
};

export { checkout, getMyOrders, getOrderById, updateOrderByOwner, cancelOrder, confirmDelivery };
