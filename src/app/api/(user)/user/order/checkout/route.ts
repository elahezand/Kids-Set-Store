// @ts-nocheck -- Legacy JavaScript; strict types pending.
import { checkout } from "@/services/server/user/checkoutRoute";

export function POST(request) {
  return checkout(request, true);
}
