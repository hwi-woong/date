import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, publicUser, wrap } from "../lib/http.js";
import { issueTokens, requireAuth, revokeRefresh, rotateRefresh } from "../lib/auth.js";
import { kakaoAuthorizeUrl, kakaoEnabled, kakaoProfileFromCode } from "../lib/kakao.js";
import { googleAuthorizeUrl, googleEnabled, googleProfileFromCode } from "../lib/google.js";
import { avatarKeyOf, avatarPath, storage } from "../lib/storage.js";
import { deleteAccount } from "../lib/deleteAccount.js";

const router = Router();

/** "MM-DD" 형식의 실제 있는 날짜인지 (2월 29일 허용) */
const validMonthDay = (s: string) => {
  const m = /^(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const month = +m[1], day = +m[2];
  return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(2024, month, 0)).getUTCDate();
};

/** 인스타그램 아이디 규칙: 영문 소문자·숫자·마침표·밑줄, 1~30자. 앞의 @는 제거 */
export const handleSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/^@/, "").toLowerCase())
  .pipe(z.string().regex(/^[a-z0-9._]{1,30}$/, "아이디는 영문·숫자·마침표·밑줄 30자 이내로 입력해주세요"));

async function authResponse(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return { ...(await issueTokens(userId)), user: publicUser(user) };
}

async function assertHandleFree(handle: string, exceptUserId?: string) {
  const taken = await prisma.user.findUnique({ where: { handle } });
  if (taken && taken.id !== exceptUserId) throw new HttpError(409, "이미 사용 중인 아이디입니다");
}

/**
 * 가입·로그인은 카카오로만 받는다.
 * 아이디·비밀번호 방식은 개발·테스트용으로 ALLOW_PASSWORD_AUTH=true 일 때만 열림.
 */
const passwordAuth = () => process.env.ALLOW_PASSWORD_AUTH === "true";
const requirePasswordAuth = () => {
  if (!passwordAuth()) throw new HttpError(410, "카카오로 로그인해주세요");
};

router.post(
  "/signup",
  wrap(async (req, res) => {
    requirePasswordAuth();
    const body = z
      .object({
        handle: handleSchema,
        password: z.string().min(6, "비밀번호는 6자 이상이어야 합니다"),
        nickname: z.string().trim().min(1, "닉네임을 입력해주세요").max(20),
      })
      .parse(req.body);
    await assertHandleFree(body.handle);
    const user = await prisma.user.create({
      data: { ...body, password: await bcrypt.hash(body.password, 10), profileDone: true },
    });
    res.status(201).json(await authResponse(user.id));
  }),
);

router.post(
  "/login",
  wrap(async (req, res) => {
    requirePasswordAuth();
    const body = z.object({ handle: z.string(), password: z.string() }).parse(req.body);
    const handle = body.handle.trim().replace(/^@/, "").toLowerCase();
    const user = await prisma.user.findUnique({ where: { handle } });
    if (user && !user.password) throw new HttpError(400, "카카오로 가입한 계정입니다. 카카오 로그인을 이용해주세요");
    if (!user || !(await bcrypt.compare(body.password, user.password!)))
      throw new HttpError(401, "아이디 또는 비밀번호가 올바르지 않습니다");
    res.json(await authResponse(user.id));
  }),
);

// 자동 로그인: 리프레시 토큰으로 새 토큰 쌍 발급
router.post(
  "/refresh",
  wrap(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string().min(1) }).parse(req.body);
    const { accessToken, refreshToken: next } = await rotateRefresh(refreshToken);
    res.json({ accessToken, refreshToken: next });
  }),
);

router.post(
  "/logout",
  wrap(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string().optional() }).parse(req.body ?? {});
    if (refreshToken) await revokeRefresh(refreshToken);
    res.status(204).end();
  }),
);

// 쓸 수 있는 로그인 방법 (로그인 화면 버튼 표시용)
router.get("/providers", (_req, res) => {
  res.json({ kakao: kakaoEnabled(), google: googleEnabled() });
});

// 구글 로그인 1단계: 인가 URL
router.get("/google/url", (req, res) => {
  if (!googleEnabled()) return res.status(503).json({ message: "구글 로그인이 아직 설정되지 않았어요" });
  res.json({ url: googleAuthorizeUrl(String(req.query.state ?? "")) });
});

// 구글 로그인 2단계: 인가 코드로 로그인/가입
router.post(
  "/google",
  wrap(async (req, res) => {
    if (!googleEnabled()) throw new HttpError(503, "구글 로그인이 아직 설정되지 않았어요");
    const { code } = z.object({ code: z.string().min(1) }).parse(req.body);
    const profile = await googleProfileFromCode(code);
    const user =
      (await prisma.user.findUnique({ where: { googleId: profile.id } })) ??
      (await prisma.user.create({
        data: { googleId: profile.id, nickname: profile.nickname?.slice(0, 20) ?? "hilog 사용자", avatarUrl: profile.avatarUrl },
      }));
    res.json(await authResponse(user.id));
  }),
);

// 카카오 로그인 1단계: 인가 URL
router.get("/kakao/url", (req, res) => {
  if (!kakaoEnabled()) return res.status(503).json({ message: "카카오 로그인이 아직 설정되지 않았어요" });
  const state = String(req.query.state ?? "");
  res.json({ url: kakaoAuthorizeUrl(state) });
});

// 카카오 로그인 2단계: 인가 코드로 로그인/가입
router.post(
  "/kakao",
  wrap(async (req, res) => {
    if (!kakaoEnabled()) throw new HttpError(503, "카카오 로그인이 아직 설정되지 않았어요");
    const { code } = z.object({ code: z.string().min(1) }).parse(req.body);
    const profile = await kakaoProfileFromCode(code);
    const user =
      (await prisma.user.findUnique({ where: { kakaoId: profile.id } })) ??
      (await prisma.user.create({
        // 아이디(handle)는 가입 직후 화면에서 설정
        data: { kakaoId: profile.id, nickname: profile.nickname ?? "hilog 사용자", avatarUrl: profile.avatarUrl },
      }));
    res.json(await authResponse(user.id));
  }),
);

router.get(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
    res.json(publicUser(user));
  }),
);

router.patch(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    const body = z
      .object({
        nickname: z.string().trim().min(1, "닉네임을 입력해주세요").max(20).optional(),
        // 인스타그램 아이디는 선택. 빈 값/null 이면 지움
        handle: z.union([handleSchema, z.literal("").transform(() => null), z.null()]).optional(),
        profileDone: z.literal(true).optional(),
        // 생일 (MM-DD). 빈 값/null 이면 지움
        birthday: z
          .union([
            z.string().refine(validMonthDay, "생일 날짜가 올바르지 않아요"),
            z.literal("").transform(() => null),
            z.null(),
          ])
          .optional(),
        // 휴대폰 번호 (선택): 하이픈·공백 허용, 숫자만 저장. 빈 값/null 이면 지움
        phone: z
          .union([
            z
              .string()
              .transform((s) => s.replace(/[\s-]/g, ""))
              .refine((s) => /^\+?\d{9,15}$/.test(s), "전화번호를 확인해주세요"),
            z.literal("").transform(() => null),
            z.null(),
          ])
          .optional(),
        // 프로필 사진: POST /api/uploads/avatar 로 올린 key, null 이면 사진 삭제
        avatarKey: z.string().regex(/^avatars\/[a-z0-9]+\/[a-f0-9]{24}\.(jpg|png|webp|gif)$/).nullable().optional(),
      })
      .parse(req.body);
    if (body.handle) await assertHandleFree(body.handle, req.userId);
    if (body.avatarKey && !body.avatarKey.startsWith(`avatars/${req.userId}/`))
      throw new HttpError(403, "내 사진만 프로필로 쓸 수 있어요");

    const before = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
    const { avatarKey, ...rest } = body;
    const user = await prisma.user.update({
      where: { id: req.userId },
      data: {
        ...rest,
        ...(avatarKey !== undefined ? { avatarUrl: avatarKey ? avatarPath(avatarKey) : null } : {}),
      },
    });
    // 이전에 올린 프로필 사진은 정리 (카카오 사진 URL은 그대로 둠)
    const oldKey = avatarKeyOf(before.avatarUrl);
    if (avatarKey !== undefined && oldKey && oldKey !== avatarKey) storage.remove(oldKey).catch(() => {});
    res.json(publicUser(user));
  }),
);

/** 회원 탈퇴: "탈퇴"를 입력해야 진행 */
router.post(
  "/me/delete",
  requireAuth,
  wrap(async (req, res) => {
    z.object({ confirm: z.literal("탈퇴", { message: "'탈퇴'를 입력해주세요" }) }).parse(req.body);
    await deleteAccount(req.userId!);
    res.json({ ok: true });
  }),
);

export default router;
