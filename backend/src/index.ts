import "dotenv/config";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import { UPLOAD_DIR, localSig, storage } from "./lib/storage.js";
import { errorHandler } from "./lib/http.js";
import authRoutes from "./routes/auth.js";
import coupleRoutes from "./routes/couple.js";
import eventRoutes from "./routes/events.js";
import postRoutes from "./routes/posts.js";
import calendarRoutes from "./routes/calendar.js";
import placeRoutes from "./routes/places.js";
import uploadRoutes from "./routes/uploads.js";
import messageRoutes from "./routes/messages.js";
import activityRoutes from "./routes/activity.js";
import pushRoutes from "./routes/push.js";
import { startCelebrationScheduler } from "./lib/celebrations.js";

const app = express();
app.set("trust proxy", 1);

const origins = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173").split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins }));
app.use(express.json());

// 로컬 저장소: 서명이 맞는 요청만 파일 제공
if (storage.kind === "local") {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  app.use(
    "/uploads",
    (req, res, next) => {
      const key = decodeURIComponent(req.path.slice(1));
      const exp = Number(req.query.exp);
      if (!localSig.verify(localSig.view(key, exp), req.query.sig, exp)) return res.status(403).end();
      next();
    },
    express.static(UPLOAD_DIR, { maxAge: "6h", index: false }),
  );
}

app.get("/api/health", (_req, res) => res.json({ ok: true, storage: storage.kind }));
// 프로필 사진: 서명된 저장소 URL로 리다이렉트 (공개 — 추측 불가능한 파일 이름)
app.get("/api/avatars/:uid/:file", async (req, res, next) => {
  try {
    const { uid, file } = req.params;
    if (!/^[a-z0-9]+$/.test(uid) || !/^[a-f0-9]{24}\.(jpg|png|webp|gif)$/.test(file)) return res.status(404).end();
    res.set("Cache-Control", "private, max-age=3600");
    res.redirect(302, await storage.viewUrl(`avatars/${uid}/${file}`));
  } catch (e) {
    next(e);
  }
});
app.use("/api/auth", authRoutes);
app.use("/api/couple", coupleRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api/places", placeRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/push", pushRoutes);
app.use(errorHandler);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`API ready on :${port} (storage: ${storage.kind})`));
startCelebrationScheduler();
