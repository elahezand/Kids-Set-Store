import connectToDB from "@/configs/db";

import { authAdmin } from "@/utils/auth/authGuard";
import validateObjectId from "@/utils/validateObjectId";

import * as cartService from "@/services/server/admin/cart";

import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectToDB();

    const admin = await authAdmin();

    if (!admin || admin.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const { id } = await params;

    if (!validateObjectId(id)) {
      return jsonError("Invalid cart ID", 400);
    }

    const result = await cartService.getCartById(id);

    if (!result.success) {
      return jsonError(result.message, result.status);
    }

    return respond({
      data: result.data,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectToDB();

    const admin = await authAdmin();

    if (!admin || admin.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const { id } = await params;

    if (!validateObjectId(id)) {
      return jsonError("Invalid cart ID", 400);
    }

    const result = await cartService.deleteCart(id);

    if (!result.success) {
      return jsonError(result.message, result.status);
    }

    return respond({
      message: "Cart deleted successfully",
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
