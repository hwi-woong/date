import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { HttpError, wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";
import { placeFields } from "../lib/place.js";
import { mediaView, signMedia } from "../lib/media.js";
import { publish } from "../lib/realtime.js";
import { notifyLater } from "../lib/push.js";

const router = Router();
router.use(requireAuth, requireCouple);

const eventSchema = z.object({
  title: z.string().min(1, "제목을 입력해주세요").max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜 형식은 YYYY-MM-DD 입니다"),
  time: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  ...placeFields,
  memo: z.string().max(2000).nullable().optional(),
});

const monthQuery = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/).optional() });

// GET /api/events?month=2026-12
router.get(
  "/",
  wrap(async (req, res) => {
    const { month } = monthQuery.parse(req.query);
    const events = await prisma.dateEvent.findMany({
      where: { coupleId: req.coupleId!, ...(month ? { date: { startsWith: month } } : {}) },
      orderBy: [{ date: "asc" }, { time: "asc" }],
      include: { _count: { select: { posts: true } } },
    });
    res.json(events);
  }),
);

router.post(
  "/",
  wrap(async (req, res) => {
    const body = eventSchema.parse(req.body);
    const event = await prisma.dateEvent.create({
      data: { ...body, coupleId: req.coupleId!, createdById: req.userId! },
    });
    publish(req.coupleId!, "activity", { type: "event", actorId: req.userId });
    notifyLater(req.coupleId!, req.userId!, (name) => ({
      title: "hilog", body: `${name}님이 ${event.date} '${event.title}' 일정을 추가했어요 📅`, url: "/",
    }));
    res.status(201).json(event);
  }),
);

async function findOwned(id: string, coupleId: string) {
  const event = await prisma.dateEvent.findFirst({ where: { id, coupleId } });
  if (!event) throw new HttpError(404, "일정을 찾을 수 없습니다");
  return event;
}

router.get(
  "/:id",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    const event = await prisma.dateEvent.findUniqueOrThrow({
      where: { id: String(req.params.id) },
      include: {
        posts: { orderBy: { createdAt: "desc" }, include: { media: { orderBy: { order: "asc" } } } },
      },
    });
    const urls = await signMedia(event.posts.flatMap((p) => p.media));
    res.json({
      ...event,
      posts: event.posts.map((p) => ({ ...p, media: p.media.map((m) => mediaView(m, urls)) })),
    });
  }),
);

router.patch(
  "/:id",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    const body = eventSchema.partial().parse(req.body);
    res.json(await prisma.dateEvent.update({ where: { id: String(req.params.id) }, data: body }));
  }),
);

router.delete(
  "/:id",
  wrap(async (req, res) => {
    await findOwned(String(req.params.id), req.coupleId!);
    await prisma.dateEvent.delete({ where: { id: String(req.params.id) } });
    res.status(204).end();
  }),
);

export default router;
