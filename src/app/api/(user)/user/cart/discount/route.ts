import { z } from "zod";
import connectToDB from "@/configs/db";
import * as cartService from "@/services/server/user/cart";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

const discountSchema = z.object({ code: z.string().trim().min(1).max(100).nullable() });

export async function POST(request: Request) {
  try {
    await connectToDB();
    const user = await authUser();
    if (!user || user.status === "expired") return jsonError("Unauthorized", 401);

    const parsed = discountSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Invalid discount code", 400);

    const result = await cartService.updateCart(user._id, parsed.data.code === null
      ? { removeCoupon: true }
      : { couponCode: parsed.data.code });
    if (!result.success) return jsonError(result.message, result.status, "details" in result ? result.details : undefined);
    return respond({ success: true, data: result.data });
  } catch (error) {
    return handleRouteError(error);
  }
}
