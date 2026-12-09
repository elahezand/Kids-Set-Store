import connectToDB from "@/configs/db";
import * as orderService from "@/services/server/user/order";
import { authUser } from "@/utils/auth/authGuard";
import { handleRouteError, jsonError, respond, validationError } from "@/utils/apiResponse";
import validate from "@/utils/validate";
import { checkoutQuoteSchema, checkoutSchema } from "@/validators/order";

const quotedCheckoutSchema = checkoutSchema.extend({
  ...checkoutQuoteSchema.shape,
  idempotencyKey: checkoutSchema.shape.idempotencyKey.unwrap(),
});

export async function checkout(request: Request, requireQuote: boolean) {
  try {
    await connectToDB();

    const user = await authUser();
    if (!user || user.status === "expired") {
      return jsonError("Unauthorized", 401);
    }

    const body = await request.json().catch(() => ({}));
    const parsed = requireQuote ? validate(quotedCheckoutSchema, body) : validate(checkoutSchema, body);

    if (!parsed.success) {
      return validationError(parsed.errors);
    }

    const { shippingAddress, paymentMethod, idempotencyKey, useWallet } = parsed.data;

    const result = await orderService.checkout(
      user._id,
      shippingAddress,
      paymentMethod,
      idempotencyKey || null,
      useWallet || false,
      "cartId" in parsed.data ? parsed.data : undefined
    );

    if (!result.success) {
      return jsonError(result.message, result.status, "details" in result ? result.details : undefined);
    }

    return respond(
      {
        success: true,
        data: result.data,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleRouteError(error);
  }
}
