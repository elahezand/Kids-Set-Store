import { randomUUID } from "node:crypto";
import logger from "@/utils/logger";

const VERIFY_URL = process.env.ZARINPAL_VERIFY_URL || "https://payment.zarinpal.com/pg/v4/payment/verify.json";
const INQUIRY_URL = process.env.ZARINPAL_INQUIRY_URL || "https://payment.zarinpal.com/pg/v4/payment/inquiry.json";
const REQUEST_URL = process.env.ZARINPAL_API_BASE_URL || "https://payment.zarinpal.com/pg/v4/payment/request.json";
const START_PAY_URL = process.env.ZARINPAL_PAYMENT_BASE_URL || "https://payment.zarinpal.com/pg/StartPay/";

const mockEnabled = process.env.ZARINPAL_MOCK === "true" && process.env.NODE_ENV !== "production";
const mockAuthority = /^mock[0-9a-f]{32}$/;
const usesSandbox =
  !mockEnabled && URL.canParse(REQUEST_URL) && new URL(REQUEST_URL).hostname === "sandbox.zarinpal.com";
export const sandboxMinimumRials = usesSandbox ? 1000 : 0;
// Fixed conversion for the demo catalog. Sandbox does not collect real money.
export const sandboxRialsPerDemoDollar = usesSandbox ? 10_000 : 0;

const mockCallback = (authority: string) => {
  const configuredCallback = process.env.ZARINPAL_PAYMENT_CALLBACK_URL;
  if (!configuredCallback) throw new Error("Missing mock payment callback");
  const callback = new URL(configuredCallback);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(callback.hostname)) {
    throw new Error("Mock payment requires a loopback callback");
  }
  callback.searchParams.set("Authority", authority);
  callback.searchParams.set("Status", "OK");
  return callback.toString();
};

const toGatewayRials = (total: unknown) => Math.round(Number(total || 0) * (sandboxRialsPerDemoDollar || 10));

const paymentUrl = (authority: string) =>
  mockEnabled && mockAuthority.test(authority)
    ? mockCallback(authority)
    : START_PAY_URL.replace(/\/?$/, "/") + authority;

const postJson = async (url: string, body: Record<string, unknown>) => {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
};

export { toGatewayRials, paymentUrl };

export const createPayment = async (amountInRial: number, description: string, mobile?: string | null) => {
  if (mockEnabled) {
    const authority = "mock" + randomUUID().replaceAll("-", "");
    mockCallback(authority);
    return { data: { code: 100, authority } };
  }

  const { response, data } = await postJson(REQUEST_URL, {
    merchant_id: process.env.ZARINPAL_MERCHANT_ID?.trim(),
    callback_url: process.env.ZARINPAL_PAYMENT_CALLBACK_URL?.trim(),
    amount: Math.round(amountInRial),
    description,
    metadata: mobile ? { mobile } : {},
  });

  if (!response.ok || !data?.data?.authority) {
    const rawCode = data?.errors?.code ?? data?.data?.code;
    const code = /^-?\d+$/.test(String(rawCode)) ? Number(rawCode) : "unavailable";
    const message = String(data?.errors?.message ?? "").toLowerCase();
    const field = /merchant[ _]id/.test(message) ? "merchant_id"
      : /callback[ _]url/.test(message) ? "callback_url"
      : /\bamount\b/.test(message) ? "amount"
      : "unknown";
    logger.error(
      `ZarinPal payment initialization failed (HTTP ${response.status}, gateway code ${code}, field ${field}, amount ${Math.round(amountInRial)} IRR, sandbox ${usesSandbox})`
    );
  }

  if (!response.ok || (data?.errors && Object.keys(data.errors).length)) {
    throw Object.assign(new Error("Payment request failed"), {
      rejected: response.status < 500 && Boolean(Object.keys(data?.errors ?? {}).length),
    });
  }

  return data;
};

export const inquirePayment = async (authority: string) => {
  const { response, data } = await postJson(INQUIRY_URL, { merchant_id: process.env.ZARINPAL_MERCHANT_ID, authority });
  if (!response.ok) throw new Error("Payment inquiry failed");
  return data.data;
};

export const verifyPayment = async (authority: string, amountInRial: number) => {
  if (mockAuthority.test(authority)) {
    return mockEnabled
      ? { success: true as const, refId: authority }
      : { success: false as const, message: "Mock payment is disabled" };
  }

  let result;
  try {
    result = await postJson(VERIFY_URL, {
      merchant_id: process.env.ZARINPAL_MERCHANT_ID,
      authority,
      amount: Math.round(amountInRial),
    });
  } catch (err) {
    return { success: false as const, unreachable: true, message: "Payment gateway unreachable" };
  }

  const { response, data } = result;
  if (!response.ok || (data?.errors && Object.keys(data.errors).length)) {
    return { success: false as const, message: "Payment verification failed" };
  }
  if (data.data?.code === 100 || data.data?.code === 101) {
    return { success: true as const, refId: data.data.ref_id };
  }

  return { success: false as const, message: "Payment not verified" };
};
