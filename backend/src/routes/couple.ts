import { Router } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, publicUser, wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";

const router = Router();
router.use(requireAuth);

const newCode = () => crypto.randomBytes(4).toString("hex").toUpperCase(); // 8자리
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜 형식은 YYYY-MM-DD 입니다");

async function coupleView(coupleId: string) {
  const c = await prisma.couple.findUniqueOrThrow({ where: { id: coupleId }, include: { users: true } });
  return { id: c.id, inviteCode: c.inviteCode, startDate: c.startDate, members: c.users.map(publicUser) };
}

// 커플 공간 만들기 → 초대 코드 발급
router.post(
  "/",
  wrap(async (req, res) => {
    if (req.coupleId) throw new HttpError(409, "이미 커플이 연결되어 있습니다");
    const body = z.object({ startDate: dateStr.optional() }).parse(req.body ?? {});
    const couple = await prisma.couple.create({
      data: { inviteCode: newCode(), startDate: body.startDate, users: { connect: { id: req.userId } } },
    });
    res.status(201).json(await coupleView(couple.id));
  }),
);

// 초대 코드로 합류
router.post(
  "/join",
  wrap(async (req, res) => {
    if (req.coupleId) throw new HttpError(409, "이미 커플이 연결되어 있습니다");
    const { code } = z.object({ code: z.string().min(1) }).parse(req.body);
    const couple = await prisma.couple.findUnique({
      where: { inviteCode: code.trim().toUpperCase() },
      include: { users: true },
    });
    if (!couple) throw new HttpError(404, "초대 코드를 찾을 수 없습니다");
    if (couple.users.length >= 2) throw new HttpError(409, "이미 두 명이 연결된 커플입니다");
    await prisma.user.update({ where: { id: req.userId }, data: { coupleId: couple.id } });
    res.json(await coupleView(couple.id));
  }),
);

router.get(
  "/",
  requireCouple,
  wrap(async (req, res) => res.json(await coupleView(req.coupleId!))),
);

router.patch(
  "/",
  requireCouple,
  wrap(async (req, res) => {
    const body = z.object({ startDate: dateStr }).parse(req.body);
    // 사귄 날은 처음 한 번만 정한다 (D-day·기념일 기준이 바뀌지 않도록)
    const updated = await prisma.couple.updateMany({ where: { id: req.coupleId!, startDate: null }, data: body });
    if (!updated.count) throw new HttpError(409, "사귄 날은 처음 한 번만 정할 수 있어요");
    res.json(await coupleView(req.coupleId!));
  }),
);

export default router;
