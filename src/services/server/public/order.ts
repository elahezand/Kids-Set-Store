// @ts-nocheck -- Legacy JavaScript; strict types pending.
import Order from "@/model/order";
import { verifyPayment } from "@/services/server/shared/zarinpal";
import { finalizeOrder } from "@/services/server/shared/order";

const STALE_CLAIM_MS = 2 * 60 * 1000;

const isFinished = (order) => order.status !== "created" && order.items.every((item) => item.stockReserved);

const toRial = (toman) => Math.round(Number(toman || 0) * 10);

const verify = async (authority) => {
  if (!authority) {
    return {
      success: false as const,
      status: 400,
      message: "Missing payment authority",
    };
  }

  const order = await Order.findOne({
    "payment.authority": authority,
  });

  if (!order) {
    return {
      success: false as const,
      status: 404,
      message: "Order not found",
    };
  }

  if (order.paymentStatus === "refunded") return { success: true as const, data: order };

  if (order.paymentStatus === "paid") {
    if (order.status === "cancelled" || isFinished(order)) {
      return {
        success: true as const,
        data: order,
      };
    }

    await finalizeOrder(order);
    await order.save();

    return {
      success: true as const,
      data: order,
    };
  }

  const now = new Date();
  const staleBefore = new Date(now.getTime() - STALE_CLAIM_MS);
  const verifyLockedUntil = new Date(now.getTime() + STALE_CLAIM_MS);

  const claimed = await Order.findOneAndUpdate(
    {
      "payment.authority": authority,
      paymentStatus: { $in: ["pending", "failed"] },
      $and: [
        { $or: [{ finalizedAt: null }, { finalizedAt: { $lt: staleBefore } }] },
        { $or: [{ verifyLockedUntil: null }, { verifyLockedUntil: { $lte: now } }] },
      ],
    },
    {
      $set: {
        verifyLockedUntil,
      },
    },
    {
      returnDocument: "after",
    }
  );

  if (!claimed) {
    return {
      success: true as const,
      data: order,
    };
  }

  const result = await verifyPayment(authority, claimed.amountRials ?? toRial(claimed.pricing.total));

  if (!result.success && result.unreachable) {
    claimed.verifyLockedUntil = null;
    await claimed.save();

    return {
      success: true as const,
      data: claimed,
    };
  }

  if (!result.success) {
    claimed.verifyLockedUntil = null;
    claimed.paymentStatus = "failed";

    await claimed.save();

    return {
      success: true as const,
      data: claimed,
    };
  }

  claimed.verifyLockedUntil = null;
  claimed.finalizedAt = new Date();
  claimed.paymentStatus = "paid";
  claimed.payment.refId = result.refId;
  claimed.payment.paidAt = new Date();

  if (claimed.status === "cancelled") {
    claimed.refundStatus = "required";
    claimed.refundDestination = "gateway";
    claimed.refundAmount = claimed.pricing.total;
    await claimed.save();
    return { success: true as const, data: claimed };
  }

  await claimed.save();

  await finalizeOrder(claimed);
  await claimed.save();

  return {
    success: true as const,
    data: claimed,
  };
};

const verifyService = {
  verify,
};

export default verifyService;
