import { hash, compare } from "bcryptjs";
import { sign, verify } from "jsonwebtoken";
import crypto from "crypto";
const hashPassword = (password: string) => {
  return hash(password, 12);
};

const verifyPassword = (password: string, hashedPassword: string) => {
  return compare(password, hashedPassword);
};

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const REFRESH_TOKEN_TTL_SECONDS = 15 * 24 * 60 * 60;

function requireSecret(name: "ACCESS_TOKEN" | "REFRESH_TOKEN"): string {
  const secret = process.env[name];
  if (!secret) throw new Error(name + " is not configured");
  return secret;
}

const generateToken = async (data: object) => {
  const token = await sign({ ...data }, requireSecret("ACCESS_TOKEN"), {
    algorithm: "HS256",
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
  });

  return token;
};
const generateRefreshToken = async (data: object) => {
  const token = await sign({ ...data }, requireSecret("REFRESH_TOKEN"), {
    algorithm: "HS256",
    expiresIn: REFRESH_TOKEN_TTL_SECONDS,
    jwtid: crypto.randomUUID(),
  });

  return token;
};

const verifyToken = async (token: string) => {
  try {
    const payload = verify(token, requireSecret("ACCESS_TOKEN"));
    return typeof payload === "string" ? null : payload;
  } catch (err) {
    return null;
  }
};

const verifyRefreshToken = async (refreshToken: string) => {
  try {
    const payload = verify(refreshToken, requireSecret("REFRESH_TOKEN"));
    return typeof payload === "string" ? null : payload;
  } catch (err) {
    return null;
  }
};

const hashToken = (token: string) => crypto.createHash("sha256").update(String(token)).digest("hex");

const compareTokenHash = (token: string | null | undefined, storedHash: string | null | undefined) => {
  if (!token || !storedHash) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(String(storedHash), "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

export {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  hashToken,
  compareTokenHash,
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  generateRefreshToken,
  verifyRefreshToken,
};

export default {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  hashToken,
  compareTokenHash,
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  generateRefreshToken,
  verifyRefreshToken,
};
