import connectToDB from "@/configs/db";
import * as orderService from "@/services/server/user/order";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";
import { checkout } from "@/services/server/user/checkoutRoute";

export async function GET(request: Request) {
  try {
    await connectToDB();

    const user = await authUser();

    if (!user || user.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const { searchParams } = new URL(request.url);
    const query = Object.fromEntries(searchParams.entries());

    const result = await orderService.getMyOrders(user._id, query);

    return respond({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export function POST(request: Request) {
  return checkout(request, false);
}
