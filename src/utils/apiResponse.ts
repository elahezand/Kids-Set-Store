import { NextResponse } from "next/server";

const ENVELOPE_KEYS = new Set(["success", "message", "data", "pagination", "errors", "meta"]);

export const normalizePagination = (pagination: unknown) => {
  if (!pagination || typeof pagination !== "object") return undefined;
  const { limit, nextCursor, hasMore } = pagination as Record<string, unknown>;
  return {
    limit: Number(limit) || null,
    nextCursor: nextCursor ?? null,
    hasMore: Boolean(hasMore),
  };
};

export const toEnvelope = (body: unknown, status = 200) => {
  const source = body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : { data: body };
  const ok = source.success ?? status < 400;

  const envelope: Record<string, unknown> = { success: Boolean(ok) };

  if (source.message) envelope.message = source.message;
  if (source.data !== undefined) envelope.data = source.data;

  const pagination = normalizePagination(source.pagination);
  if (pagination) envelope.pagination = pagination;

  if (source.errors !== undefined) envelope.errors = source.errors;

  const extra = Object.fromEntries(
    Object.entries(source).filter(([key, value]) => !ENVELOPE_KEYS.has(key) && value !== undefined)
  );
  const meta = { ...Object(source.meta), ...extra };
  if (Object.keys(meta).length) envelope.meta = meta;

  if (!envelope.success && !envelope.message) envelope.message = "Request failed";

  return envelope;
};

export const respond = (body: unknown = {}, init: ResponseInit = {}) => NextResponse.json(toEnvelope(body, init.status ?? 200), init);

export const ok = (data?: unknown, { status = 200, message, meta }: { status?: number; message?: unknown; meta?: unknown } = {}) =>
  respond({ success: true, data, message, meta }, { status });

export const created = (data: unknown, message?: unknown) => ok(data, { status: 201, message });

export const paginated = (result: { data?: unknown; pagination?: unknown } | null | undefined, { meta, message }: { meta?: unknown; message?: unknown } = {}) =>
  respond({ success: true, data: result?.data ?? [], pagination: result?.pagination, meta, message });

export const jsonError = (message: unknown, status = 400, errors?: unknown) => respond({ success: false, message, errors }, { status });

export const fromService = (result: { success?: boolean; message?: unknown; status?: number; details?: unknown; data?: unknown } | null | undefined, { status = 200, message }: { status?: number; message?: unknown } = {}) =>
  result?.success === false
    ? jsonError(result.message, result.status || 400, result.details)
    : respond({ success: true, message: message ?? result?.message, data: result?.data }, { status });

export const formDataToObject = (formData: FormData, { skipEmpty = false } = {}) => {
  const result: Record<string, FormDataEntryValue> = {};

  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") {
      if (skipEmpty && value.trim() === "") continue;
      result[key] = value;
    } else if (value && value.size > 0) {
      result[key] = value;
    }
  }

  return result;
};

export const validationError = (errorsOrZodError: unknown[] | { issues: readonly { path: readonly PropertyKey[]; message: string }[] }) => {
  const errors = Array.isArray(errorsOrZodError)
    ? errorsOrZodError
    : errorsOrZodError.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));

  return jsonError("Validation failed", 400, errors);
};

export const handleRouteError = (error: unknown, label = "API") => {
  const err = error as { code?: number; keyValue?: object; name?: string; statusCode?: number; status?: number; message?: string } | null | undefined;
  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return jsonError(field ? `${field} already exists` : "Already exists", 409);
  }

  if (err?.name === "AppError" || (err?.statusCode && err?.message)) {
    return jsonError(err.message, err.statusCode || err.status || 400);
  }

  console.error(`${label} failed:`, err);
  return jsonError("Internal server error", 500);
};
