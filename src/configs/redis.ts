import { createClient } from "redis";
import logger from "@/utils/logger";

const url = process.env.REDIS_URL?.trim();
const onVercel = process.env.VERCEL === "1";
const socket = onVercel
  ? {
      connectTimeout: 2500,
      reconnectStrategy: (retries: number): number | false => (retries >= 2 ? false : 200 * (retries + 1)),
    }
  : {};

const redisClient = createClient({
  ...(url ? { url } : {}),
  socket: url
    ? socket
    : {
        ...socket,
        host: process.env.REDIS_HOST || "127.0.0.1",
        port: Number(process.env.REDIS_PORT || 6379),
      },
});

redisClient.on("connect", () => logger.info("connecting to redis"));
redisClient.on("error", (error) => logger.error(`can not connect to redis: ${error}`));
redisClient.on("ready", () => logger.info("redis is connect and ready to use"));

if (process.env.NEXT_PHASE !== "phase-production-build") {
  if (onVercel && !url) {
    logger.error("REDIS_URL is required on Vercel");
  } else {
    redisClient.connect().catch((error) => logger.error(`can not connect to redis: ${error}`));
  }
}

export default redisClient;
