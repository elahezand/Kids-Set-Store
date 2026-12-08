import type { ZodType } from "zod";

const validate = <Output>(schema: ZodType<Output>, body: unknown) => {
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    const errors = parsed.error.issues.map((err) => ({
      field: err.path.join("."),
      message: err.message,
      expected: "expected" in err ? err.expected : undefined,
      received: "received" in err ? err.received : undefined,
    }));

    return {
      success: false as const,
      errors,
    };
  }

  return {
    success: true as const,
    data: parsed.data,
  };
};

export default validate;
