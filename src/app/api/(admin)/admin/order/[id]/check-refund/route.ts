import connectToDB from "@/configs/db";
import { authAdmin } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";
import validateObjectId from "@/utils/validateObjectId";
import Order from "@/model/order";
import { inquirePayment } from "@/services/server/shared/zarinpal";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectToDB();
    const admin = await authAdmin();
    if (!admin || admin.status === "expired") return jsonError("Unauthorized", 401);
    const { id } = await params;
    if (!validateObjectId(id)) return jsonError("Invalid order id", 400);
    const order = await Order.findById(id);
    if (!order) return jsonError("Order not found", 404);
    if (order.paymentStatus === "refunded") return respond({ success: true, data: order });
    if (order.refundStatus !== "required" || !order.payment?.authority) {
      return jsonError("No online refund is expected for this order", 409);
    }
    const result = await inquirePayment(order.payment.authority);
    if (result?.code !== 100 || result.status?.toUpperCase() !== "REVERSED") {
      return jsonError("The gateway has not confirmed a refund", 409);
    }
    const data = await Order.findOneAndUpdate(
      { _id: id, status: "cancelled", paymentStatus: "paid", refundStatus: "required" },
      { $set: { paymentStatus: "refunded", refundStatus: "refunded", refundedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!data) return jsonError("Refund status changed. Refresh the order.", 409);
    return respond({ success: true, data });
  } catch (error) {
    return handleRouteError(error);
  }
}
