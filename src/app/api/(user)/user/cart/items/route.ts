// @ts-nocheck -- Legacy JavaScript; strict types pending.
export { POST } from "../route";

import connectToDB from "@/configs/db";
import cartService from "@/services/server/user/cart";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

export async function DELETE() {
  try {
    await connectToDB();
    const user = await authUser();
    if (!user || user.status === "expired") return jsonError("Unauthorized", 401);

    const result = await cartService.updateCart(user._id, { items: [], removeCoupon: true });
    if (!result.success) return jsonError(result.message, result.status, result.details);
    return respond({ success: true, data: result.data });
  } catch (error) {
    return handleRouteError(error);
  }
}
