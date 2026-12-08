import "dotenv/config";
import express from "express";
import cors from "cors";
import fs from "node:fs";
import { UPLOAD_DIR } from "./lib/upload.js";
import { errorHandler } from "./lib/http.js";
import authRoutes from "./routes/auth.js";
import coupleRoutes from "./routes/couple.js";
import eventRoutes from "./routes/events.js";
import postRoutes from "./routes/posts.js";
import calendarRoutes from "./routes/calendar.js";
import placeRoutes from "./routes/places.js";

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? "http://localhost:5173" }));
app.use(express.json());
app.use("/uploads", express.static(UPLOAD_DIR, { maxAge: "7d" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRoutes);
app.use("/api/couple", coupleRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/calendar", calendarRoutes);
app.use("/api/places", placeRoutes);
app.use(errorHandler);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`API ready on http://localhost:${port}`));
