import type { NextFunction, Request, Response } from "express";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { prisma } from "./prisma.js";
import { HttpError } from "./http.js";

const SECRET = process.env.JWT_SECRET ?? "dev-secret";
const ACCESS_TTL = "15m";
const REFRESH_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60일, 쓸 때마다 연장
const ROTATE_GRACE_MS = 30 * 1000; // 여러 탭이 동시에 갱신해도 튕기지 않도록

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export function signAccess(userId: string) {
  return jwt.sign({ sub: userId }, SECRET, { expiresIn: ACCESS_TTL });
}

/** 액세스 토큰 + 리프레시 토큰 발급 */
export async function issueTokens(userId: string) {
  const refreshToken = crypto.randomBytes(32).toString("hex");
  await prisma.refreshToken.create({
    data: { userId, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
  });
  return { accessToken: signAccess(userId), refreshToken };
}

/** 리프레시 토큰 회전: 기존 토큰은 짧은 유예 후 만료, 새 토큰 발급 */
export async function rotateRefresh(raw: string) {
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: sha256(raw) } });
  if (!row || row.expiresAt < new Date()) throw new HttpError(401, "다시 로그인해주세요");
  const graceEnd = new Date(Date.now() + ROTATE_GRACE_MS);
  if (row.expiresAt > graceEnd) await prisma.refreshToken.update({ where: { id: row.id }, data: { expiresAt: graceEnd } });
  // 만료된 토큰 정리
  await prisma.refreshToken.deleteMany({ where: { userId: row.userId, expiresAt: { lt: new Date() } } });
  return { userId: row.userId, ...(await issueTokens(row.userId)) };
}

export async function revokeRefresh(raw: string) {
  await prisma.refreshToken.deleteMany({ where: { tokenHash: sha256(raw) } });
}

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      coupleId?: string | null;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw new HttpError(401, "로그인이 필요합니다");
    const payload = jwt.verify(token, SECRET) as { sub: string };
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new HttpError(401, "사용자를 찾을 수 없습니다");
    req.userId = user.id;
    req.coupleId = user.coupleId;
    next();
  } catch (e) {
    next(e instanceof HttpError ? e : new HttpError(401, "인증이 만료되었습니다"));
  }
}

/** 커플 연결이 완료된 사용자만 통과 */
export function requireCouple(req: Request, _res: Response, next: NextFunction) {
  if (!req.coupleId) return next(new HttpError(403, "먼저 커플을 연결해주세요"));
  next();
}
