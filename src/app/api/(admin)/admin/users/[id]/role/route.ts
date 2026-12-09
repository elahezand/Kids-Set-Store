import connectToDB from "@/configs/db";
import { authAdmin } from "@/utils/auth/authGuard";
import validateObjectId from "@/utils/validateObjectId";
import * as userService from "@/services/server/admin/user";
import { handleRouteError, jsonError, respond } from "@/utils/apiResponse";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectToDB();

    const admin = await authAdmin();
    if (!admin || admin.status === "expired") return jsonError("Unauthorized", 401);

    const { id } = await params;

    if (!validateObjectId(id)) {
      return jsonError("Invalid user ID", 400);
    }

    const result = await userService.toggleRole(id, admin._id);

    if (!result.success) {
      return jsonError(result.message, result.status);
    }

    return respond({
      success: true,
      message: "Role updated successfully",
      data: result.data,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
