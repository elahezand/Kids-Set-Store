import redisClient from "@/configs/redis";
import logger from "@/utils/logger";

const PREFIX = "cache:";

export const CACHE_KEYS = Object.freeze({
  categories: `${PREFIX}categories:tree`,
  info: `${PREFIX}info:main`,
  stats: `${PREFIX}stats:public`,
  products: `${PREFIX}products`,
});

export const remember = async <Value>(key: string, ttlSeconds: number, compute: () => Value | Promise<Value>): Promise<Value> => {
  try {
    const cached = await redisClient.get(key);
    if (cached !== null && cached !== undefined) return JSON.parse(cached) as Value;
  } catch (error) {
    logger.warn("[cache] read failed:", key, error instanceof Error ? error.message : error);
  }

  const value = await compute();

  try {
    if (value !== undefined) {
      await redisClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
    }
  } catch (error) {
    logger.warn("[cache] write failed:", key, error instanceof Error ? error.message : error);
  }

  return value;
};

const invalidateCache = async (...patterns: (string | readonly string[] | null | undefined)[]) => {
  const list = patterns.flat().filter((pattern): pattern is string => Boolean(pattern));
  if (!list.length) return;

  try {
    for (const raw of list) {
      const pattern = raw.startsWith("/api/products") ? `${CACHE_KEYS.products}*` : raw;

      if (!pattern.includes("*")) {
        await redisClient.del(pattern);
        continue;
      }

      for await (const keys of redisClient.scanIterator({ MATCH: pattern })) {
        if (keys.length) await redisClient.del(keys);
      }
    }
  } catch (error) {
    logger.warn("[cache] invalidate failed:", error instanceof Error ? error.message : error);
  }
};

export default invalidateCache;
