import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";
import { storage } from "../lib/storage.js";

const router = Router();
router.use(requireAuth, requireCouple);

/**
 * GET /api/calendar?month=2026-12
 * 날짜별 요약: { "2026-12-08": { events: [...], postCount, thumbnail } }
 */
router.get(
  "/",
  wrap(async (req, res) => {
    const { month } = z.object({ month: z.string().regex(/^\d{4}-\d{2}$/) }).parse(req.query);
    const coupleId = req.coupleId!;
    const [events, posts] = await Promise.all([
      prisma.dateEvent.findMany({
        where: { coupleId, date: { startsWith: month } },
        orderBy: [{ date: "asc" }, { time: "asc" }],
        select: { id: true, title: true, date: true, time: true, location: true, placeId: true, lat: true, lng: true },
      }),
      prisma.post.findMany({
        where: { coupleId, date: { startsWith: month } },
        orderBy: { createdAt: "asc" },
        select: { id: true, date: true, media: { orderBy: { order: "asc" }, take: 1 } },
      }),
    ]);

    type Day = { events: typeof events; postCount: number; thumbnail: { url: string; type: string } | null };
    const days: Record<string, Day> = {};
    const day = (d: string) => (days[d] ??= { events: [], postCount: 0, thumbnail: null });

    for (const e of events) day(e.date).events.push(e);
    for (const p of posts) {
      const d = day(p.date);
      d.postCount++;
      // 사진을 우선 썸네일로 사용
      const m = p.media[0];
      if (m && (!d.thumbnail || (d.thumbnail.type === "video" && m.type === "image")))
        d.thumbnail = { url: m.key, type: m.type }; // 아래에서 서명 URL로 변환
    }
    await Promise.all(
      Object.values(days).map(async (d) => {
        if (d.thumbnail) d.thumbnail.url = await storage.viewUrl(d.thumbnail.url);
      }),
    );
    res.json({ month, days });
  }),
);

export default router;
