import { checkout } from "@/services/server/user/checkoutRoute";

export function POST(request: Request) {
  return checkout(request, true);
}
