import connectToDB from "@/configs/db";
import { authAdmin } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";
import validateObjectId from "@/utils/validateObjectId";
import { cancelOrderItemSchema } from "@/validators/order";
import { cancelOrderTransaction } from "@/services/server/shared/order";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectToDB();
    const admin = await authAdmin();
    if (!admin || admin.status === "expired") return jsonError("Unauthorized", 401);
    const { id } = await params;
    if (!validateObjectId(id)) return jsonError("Invalid order id", 400);
    const body = cancelOrderItemSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return jsonError("Invalid order item or reason", 400);
    const data = await cancelOrderTransaction(id, { actor: "admin", itemId: body.data.item, reason: body.data.reason });
    return respond({ success: true, data });
  } catch (error) {
    return handleRouteError(error);
  }
}
