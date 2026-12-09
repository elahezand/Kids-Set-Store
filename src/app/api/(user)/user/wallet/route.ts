import connectToDB from "@/configs/db";
import * as walletService from "@/services/server/user/wallet";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

export async function GET(request: Request) {
  try {
    await connectToDB();

    const user = await authUser();

    if (!user || user.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const { searchParams } = new URL(request.url);

    const query = Object.fromEntries(searchParams.entries());

    const result = await walletService.getMyWallet(user._id, query);

    if (!result.success) {
      return jsonError(result.message, result.status);
    }

    return respond(result);
  } catch (error) {
    return handleRouteError(error);
  }
}
