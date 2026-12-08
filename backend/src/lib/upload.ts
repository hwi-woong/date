import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import { HttpError } from "./http.js";

export const UPLOAD_DIR = path.resolve("uploads");

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) cb(null, true);
    else cb(new HttpError(400, "사진 또는 동영상만 업로드할 수 있습니다"));
  },
});

export const mediaType = (mime: string) => (mime.startsWith("video/") ? "video" : "image");
