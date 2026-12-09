import connectToDB from "@/configs/db";
import * as favoriteService from "@/services/server/user/favorite";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

export async function POST(request: Request) {
  try {
    await connectToDB();

    const user = await authUser();

    if (!user || user.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const body = await request.json();

    const result = await favoriteService.toggleFavorite(user._id, body.productId);

    return respond(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
