import { Router } from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import { z } from "zod";
import { HttpError, wrap } from "../lib/http.js";
import { requireAuth, requireCouple } from "../lib/auth.js";
import { MEDIA_LIMITS, localPath, localSig, storage } from "../lib/storage.js";
import { THUMBNAIL_MAX_BYTES, thumbnailKey } from "../lib/media.js";

const router = Router();

/**
 * POST /api/uploads/presign
 * { files: [{ name, type, size, thumbnailSize? }] } → [{ key, type, uploadUrl, thumbnailUploadUrl? }]
 * 브라우저는 uploadUrl로 PUT (Content-Type 헤더 포함) 후 key를 게시물 생성에 사용
 */
router.post(
  "/presign",
  requireAuth,
  requireCouple,
  wrap(async (req, res) => {
    const { files } = z
      .object({
        files: z
          .array(z.object({
            name: z.string().max(255), type: z.string().max(100), size: z.number().int().positive(),
            thumbnailSize: z.number().int().positive().max(THUMBNAIL_MAX_BYTES).optional(),
          }))
          .min(1, "파일을 선택해주세요")
          .max(10, "한 번에 10개까지 올릴 수 있어요"),
      })
      .parse(req.body);

    const month = new Date().toISOString().slice(0, 7);
    const result = await Promise.all(
      files.map(async (f) => {
        const kind = f.type.startsWith("video/") ? "video" : f.type.startsWith("image/") ? "image" : null;
        if (!kind) throw new HttpError(400, "사진 또는 동영상만 올릴 수 있어요");
        if (f.size > MEDIA_LIMITS[kind])
          throw new HttpError(
            400,
            `${kind === "video" ? "동영상" : "사진"}은 ${MEDIA_LIMITS[kind] / 1024 / 1024}MB까지 올릴 수 있어요`,
          );
        const ext = path.extname(f.name).toLowerCase().replace(/[^.a-z0-9]/g, "").slice(0, 8);
        const key = `couples/${req.coupleId}/${month}/${crypto.randomBytes(12).toString("hex")}${ext}`;
        const [uploadUrl, thumbnailUploadUrl] = await Promise.all([
          storage.presignUpload(key, f.type, f.size),
          f.thumbnailSize
            ? storage.presignUpload(thumbnailKey(key), "image/jpeg", f.thumbnailSize).catch(() => undefined)
            : undefined,
        ]);
        return { key, type: kind, uploadUrl, thumbnailUploadUrl };
      }),
    );
    res.json(result);
  }),
);

/**
 * POST /api/uploads/avatar
 * { type, size } → { key, uploadUrl } — 프로필 사진 (커플 연결 전에도 가능)
 * 올린 뒤 PATCH /api/auth/me { avatarKey } 로 적용
 */
const AVATAR_TYPES: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
export const AVATAR_MAX = 10 * 1024 * 1024;
router.post(
  "/avatar",
  requireAuth,
  wrap(async (req, res) => {
    const { type, size } = z.object({ type: z.string(), size: z.number().int().positive() }).parse(req.body);
    const ext = AVATAR_TYPES[type];
    if (!ext) throw new HttpError(400, "JPG, PNG, WEBP, GIF 사진만 올릴 수 있어요");
    if (size > AVATAR_MAX) throw new HttpError(400, "프로필 사진은 10MB까지 올릴 수 있어요");
    const key = `avatars/${req.userId}/${crypto.randomBytes(12).toString("hex")}${ext}`;
    res.json({ key, uploadUrl: await storage.presignUpload(key, type, size) });
  }),
);

/** 로컬 저장소용 업로드 수신 (R2 사용 시에는 쓰지 않음) */
router.put(
  "/local",
  wrap(async (req, res) => {
    if (storage.kind !== "local") throw new HttpError(404, "Not found");
    const key = String(req.query.key ?? "");
    const exp = Number(req.query.exp);
    const size = Number(req.query.size);
    if (!localSig.verify(localSig.upload(key, exp, size), req.query.sig, exp))
      throw new HttpError(403, "업로드 링크가 만료되었거나 올바르지 않아요");

    const file = localPath(key);
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    let received = 0;
    const limit = new Transform({
      transform(chunk, _enc, cb) {
        received += chunk.length;
        cb(received > size ? new HttpError(413, "파일 크기가 다릅니다") : null, chunk);
      },
    });
    try {
      await pipeline(req, limit, fs.createWriteStream(file));
    } catch (e) {
      await fs.promises.rm(file, { force: true });
      throw e;
    }
    res.status(200).end();
  }),
);

export default router;
