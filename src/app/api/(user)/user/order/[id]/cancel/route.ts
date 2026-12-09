import connectToDB from "@/configs/db";
import * as orderService from "@/services/server/user/order";
import { authUser } from "@/utils/auth/authGuard";
import { cancelOrderSchema } from "@/validators/order";
import validateObjectId from "@/utils/validateObjectId";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectToDB();

    const user = await authUser();

    if (!user || user.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const { id } = await params;

    if (!validateObjectId(id)) {
      return jsonError("Invalid order id", 400);
    }

    const body = cancelOrderSchema.safeParse(await request.json().catch(() => ({})));
    if (!body.success) return jsonError("Invalid cancellation reason", 400);
    const result = await orderService.cancelOrder(id, user._id, body.data.reason);

    if (!result.success) {
      return jsonError(result.message, result.status);
    }

    return respond({
      success: true,
      data: result.data,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
