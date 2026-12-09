import invalidateCache, { CACHE_KEYS } from "@/utils/cache";
import Info from "@/model/info";
import type { z } from "zod";
import type { infoSchema } from "@/validators/info";

type InfoInput = z.output<typeof infoSchema>;

const createInfo = async (data: InfoInput) => {
  const exists = await Info.findOne({
    key: "main",
  });

  if (exists) {
    return {
      success: false as const,
      status: 409,
      message: "Info already exists",
    };
  }

  const info = await Info.create({
    key: "main",
    ...data,
  });

  return {
    success: true as const,
    data: info,
  };
};

const updateInfo = async (data: Partial<InfoInput>) => {
  const allowedFields = ["phone", "email", "logo", "address", "socials"] as const;

  const update: Record<string, unknown> = {};

  for (const key of allowedFields) {
    if (data[key] !== undefined) {
      update[key] = data[key];
    }
  }

  const info = await Info.findOneAndUpdate(
    { key: "main" },
    { $set: update },
    {
      returnDocument: "after",
      runValidators: true,
      upsert: true,
    }
  );

  return {
    success: true as const,
    data: info,
  };
};

const deleteInfo = async () => {
  return {
    success: false as const,
    status: 403,
    message: "Deleting singleton config is not allowed",
  };
};

const clearsCache =
  <Args extends unknown[], Result extends { success: boolean }>(fn: (...args: Args) => Promise<Result>) =>
  async (...args: Args) => {
    const result = await fn(...args);
    if (result?.success !== false) await invalidateCache(CACHE_KEYS.info);
    return result;
  };

const createInfoCached = clearsCache(createInfo);
const deleteInfoCached = clearsCache(deleteInfo);
const updateInfoCached = clearsCache(updateInfo);

export { createInfoCached as createInfo, deleteInfoCached as deleteInfo, updateInfoCached as updateInfo };
