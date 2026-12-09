import mongoose from "mongoose";
import Session from "@/model/session";
import redisClient from "@/configs/redis";
import logger from "@/utils/logger";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  generateToken,
  generateRefreshToken,
  verifyRefreshToken,
  hashToken,
  compareTokenHash,
} from "@/utils/auth";
type SessionId = string | mongoose.Types.ObjectId;
type SessionRequest = Pick<Request, "headers"> | null | undefined;

const ROTATION_GRACE_MS = 30 * 1000;
const revokedKey = (sid: string) => `session:revoked:${sid}`;

async function markRevokedInCache(sessionIds: SessionId[]) {
  try {
    await Promise.all(
      sessionIds.map((sid) => redisClient.set(revokedKey(String(sid)), "1", { EX: ACCESS_TOKEN_TTL_SECONDS }))
    );
  } catch (err) {
    logger.error("[session] could not cache revoked session ids:", err);
  }
}

function clientInfo(req: SessionRequest) {
  const header = (name: string) => req?.headers?.get?.(name) || "";
  return {
    userAgent: header("user-agent").slice(0, 500),
    ip: header("x-forwarded-for").split(",")[0].trim() || header("x-real-ip"),
  };
}

async function issueTokens(user: { _id: SessionId }, sessionId: SessionId) {
  const accessToken = await generateToken({ id: user._id, sid: sessionId });
  const refreshToken = await generateRefreshToken({ id: user._id, sid: sessionId });
  return { accessToken, refreshToken };
}

async function createSession(user: { _id: SessionId }, req?: SessionRequest) {
  const session = new Session({
    user: user._id,
    tokenHash: "pending",
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    ...clientInfo(req),
  });

  const tokens = await issueTokens(user, session._id);
  session.tokenHash = hashToken(tokens.refreshToken);
  await session.save();

  return { session, ...tokens };
}

async function rotateSession(refreshToken: string, req?: SessionRequest) {
  const payload = await verifyRefreshToken(refreshToken);
  if (!payload?.sid || !payload?.id) return { ok: false as const, reason: "invalid_token" };

  const session = await Session.findById(payload.sid);
  if (!session || String(session.user) !== String(payload.id)) {
    return { ok: false as const, reason: "session_not_found" };
  }
  if (!session.isActive()) return { ok: false as const, reason: "session_inactive" };

  const user = { _id: session.user };

  if (compareTokenHash(refreshToken, session.tokenHash)) {
    const tokens = await issueTokens(user, session._id);
    session.previousTokenHash = session.tokenHash;
    session.tokenHash = hashToken(tokens.refreshToken);
    session.rotatedAt = new Date();
    session.lastUsedAt = new Date();
    session.expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);
    const info = clientInfo(req);
    if (info.ip) session.ip = info.ip;
    await session.save();
    return { ok: true as const, ...tokens };
  }

  const inGrace = session.rotatedAt && Date.now() - session.rotatedAt.getTime() < ROTATION_GRACE_MS;
  if (inGrace && compareTokenHash(refreshToken, session.previousTokenHash)) {
    const accessToken = await generateToken({ id: session.user, sid: session._id });
    return { ok: true as const, accessToken, refreshToken: null };
  }

  logger.warn(`[session] refresh token reuse detected, revoking session ${session._id}`);
  await revokeSession(session._id, "reuse_detected");
  return { ok: false as const, reason: "reuse_detected" };
}

async function revokeSession(sessionId: SessionId | null | undefined, reason = "logout") {
  if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) return false;
  const res = await Session.updateOne(
    { _id: sessionId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokedReason: reason } }
  );
  await markRevokedInCache([sessionId]);
  return res.modifiedCount > 0;
}

async function revokeAllUserSessions(userId: SessionId, reason = "logout_all", { exceptSessionId = null }: { exceptSessionId?: string | null } = {}) {
  const filter: { user: SessionId; revokedAt: null; _id?: { $ne: string } } = { user: userId, revokedAt: null };
  if (exceptSessionId) filter._id = { $ne: exceptSessionId };

  const sessions = await Session.find(filter).select("_id").lean();
  if (!sessions.length) return 0;

  const ids = sessions.map((s) => s._id);
  await Session.updateMany({ _id: { $in: ids } }, { $set: { revokedAt: new Date(), revokedReason: reason } });
  await markRevokedInCache(ids);
  return ids.length;
}

export { createSession, rotateSession, revokeSession, revokeAllUserSessions };
