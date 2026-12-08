// @ts-nocheck -- Legacy JavaScript; strict types pending.
import connectToDB from "@/configs/db";
import cartService from "@/services/server/user/cart";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

export async function DELETE(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  try {
    await connectToDB();

    const user = await authUser();

    if (!user || user.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const { itemId } = await params;

    const result = await cartService.removeFromCart(user._id, itemId);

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

export async function PATCH(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  try {
    await connectToDB();
    const user = await authUser();
    if (!user || user.status === "expired") return jsonError("Unauthorized", 401);

    const { itemId } = await params;
    const body = await request.json().catch(() => null);
    const quantity = body?.quantity;
    if (!/^[a-f0-9]{24}$/i.test(itemId) || !Number.isSafeInteger(quantity) || quantity < 1) {
      return jsonError("A valid cart item and positive integer quantity are required", 400);
    }

    const result = await cartService.setQuantity(user._id, itemId, quantity);
    if (!result.success) return jsonError(result.message, result.status, result.details);
    return respond({ success: true, data: result.data });
  } catch (error) {
    return handleRouteError(error);
  }
}
