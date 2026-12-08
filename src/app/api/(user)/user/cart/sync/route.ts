// @ts-nocheck -- Legacy JavaScript; strict types pending.
import { z } from "zod";
import connectToDB from "@/configs/db";
import cartService from "@/services/server/user/cart";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const syncSchema = z.object({
  items: z.array(z.object({
    productId: id,
    variantId: id.nullish(),
    quantity: z.number().int().min(1).max(50),
  })).max(50),
});

export async function POST(request: Request) {
  try {
    await connectToDB();
    const user = await authUser();
    if (!user || user.status === "expired") return jsonError("Unauthorized", 401);

    const parsed = syncSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError("Invalid cart items", 400);

    const result = await cartService.sync(user._id, parsed.data.items);
    if (!result.success) return jsonError(result.message, result.status, result.details);
    return respond({ success: true, data: result.data });
  } catch (error) {
    return handleRouteError(error);
  }
}
