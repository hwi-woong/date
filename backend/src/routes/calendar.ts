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
        select: { id: true, date: true, media: { orderBy: { order: "asc" }, take: 4 } },
      }),
    ]);

    type Thumb = { url: string; type: string };
    type Day = { events: typeof events; postCount: number; thumbnail: Thumb | null; thumbnails: Thumb[] };
    const days: Record<string, Day> = {};
    const day = (d: string) => (days[d] ??= { events: [], postCount: 0, thumbnail: null, thumbnails: [] });

    for (const e of events) day(e.date).events.push(e);
    // 그날 사진 최대 4장 (게시물마다 첫 사진 → 모자라면 같은 게시물의 다음 사진). 사진을 동영상보다 먼저
    const media: Record<string, { key: string; type: string; rank: number }[]> = {};
    for (const p of posts) {
      day(p.date).postCount++;
      p.media.forEach((m, i) => (media[p.date] ??= []).push({ key: m.key, type: m.type, rank: i * 2 + (m.type === "video" ? 1 : 0) }));
    }
    await Promise.all(
      Object.entries(media).map(async ([date, list]) => {
        const picked = list.sort((a, b) => a.rank - b.rank).slice(0, 4);
        const d = day(date);
        d.thumbnails = await Promise.all(picked.map(async (m) => ({ url: await storage.viewUrl(m.key), type: m.type })));
        d.thumbnail = d.thumbnails[0] ?? null;
      }),
    );
    res.json({ month, days });
  }),
);

export default router;
