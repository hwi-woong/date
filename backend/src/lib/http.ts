import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** async 핸들러의 에러를 next()로 전달 */
export const wrap =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res, next).catch(next);

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });
  if (err instanceof ZodError)
    return res.status(400).json({ message: err.issues[0]?.message ?? "잘못된 요청입니다" });
  console.error(err);
  res.status(500).json({ message: "서버 오류가 발생했습니다" });
}

export const publicUser = (u: {
  id: string; handle: string | null; nickname: string; avatarUrl: string | null; coupleId: string | null; kakaoId: string | null; profileDone: boolean; birthday: string | null; phone: string | null;
}) => ({
  id: u.id,
  handle: u.handle,
  nickname: u.nickname,
  avatarUrl: u.avatarUrl,
  coupleId: u.coupleId,
  kakaoLinked: Boolean(u.kakaoId),
  profileDone: u.profileDone,
  birthday: u.birthday,
  phone: u.phone, // 본인과 연인에게만 내려감 (/auth/me, /couple)
});
