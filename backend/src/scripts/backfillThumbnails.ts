import "dotenv/config";
import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { parseArgs, promisify } from "node:util";
import { THUMBNAIL_MAX_BYTES, thumbnailKey } from "../lib/media.js";
import { prisma } from "../lib/prisma.js";
import { storage } from "../lib/storage.js";

const ffmpeg = promisify(execFile);
const localApi = process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT ?? 4000}`;
const absolute = (url: string) => new URL(url, localApi);

async function upload(key: string, image: Uint8Array<ArrayBuffer>) {
  const url = await storage.presignUpload(key, "image/jpeg", image.byteLength);
  const result = await fetch(absolute(url), {
    method: "PUT",
    headers: { "Content-Type": "image/jpeg" },
    body: image,
    signal: AbortSignal.timeout(30_000),
  });
  await result.body?.cancel();
  if (result.ok) return;

  // 업로드 후 DB 갱신이 실패했거나 다른 작업이 같은 썸네일을 먼저 올렸을 수 있다.
  const existing = await fetch(absolute(await storage.viewUrl(key)), {
    headers: { Range: "bytes=0-0" },
    signal: AbortSignal.timeout(10_000),
  });
  await existing.body?.cancel();
  if (!existing.ok) throw new Error("썸네일 저장에 실패했어요");
}

async function backfill(medium: { id: string; key: string }) {
  const folder = await mkdtemp(join(tmpdir(), "hilog-thumb-"));
  const source = join(folder, "original");
  const output = join(folder, "thumb.jpg");
  const key = thumbnailKey(medium.key);
  try {
    const response = await fetch(absolute(await storage.viewUrl(medium.key)), { signal: AbortSignal.timeout(60_000) });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error("원본을 읽을 수 없어요");
    }
    await pipeline(response.body, createWriteStream(source));
    await ffmpeg("ffmpeg", [
      "-nostdin", "-loglevel", "error", "-protocol_whitelist", "file,pipe",
      "-format_whitelist", "image2,jpeg_pipe,png_pipe,webp_pipe,gif,heif,heic,jpegxl_pipe,bmp_pipe,tiff_pipe,mov,matroska,webm,avi,mpegts",
      "-threads", "1", "-i", source, "-map", "0:v:0", "-frames:v", "1",
      "-vf", "scale=320:320:force_original_aspect_ratio=decrease", "-q:v", "3", "-threads", "1", output,
    ], { timeout: 30_000 });
    const image = await readFile(output);
    if (!image.byteLength || image.byteLength > THUMBNAIL_MAX_BYTES) throw new Error("썸네일 크기가 올바르지 않아요");
    await upload(key, image);
    const updated = await prisma.media.updateMany({ where: { id: medium.id, hasThumbnail: false }, data: { hasThumbnail: true } });
    if (!updated.count && !(await prisma.media.findUnique({ where: { id: medium.id }, select: { id: true } }))) {
      await storage.remove(key);
    }
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

async function run() {
  const { values } = parseArgs({ options: { limit: { type: "string", default: "100" }, after: { type: "string" } } });
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error("--limit은 1~500이어야 해요");
  await ffmpeg("ffmpeg", ["-version"]).catch(() => { throw new Error("FFmpeg을 설치한 환경에서 실행해주세요"); });

  const rows = await prisma.media.findMany({
    where: { hasThumbnail: false, ...(values.after === undefined ? {} : { id: { gt: values.after } }) },
    orderBy: { id: "asc" },
    select: { id: true, key: true },
    take: limit + 1,
  });
  let failed = 0;
  const batch = rows.slice(0, limit);
  for (const medium of batch) {
    try {
      await backfill(medium);
    } catch {
      failed++;
      console.error(`썸네일을 만들지 못했어요 (${medium.id})`);
    }
  }
  console.log(`썸네일 ${batch.length - failed}개 처리, ${failed}개 실패`);
  if (rows.length > limit) console.log(`계속하려면 npm run media:backfill -- --after ${batch.at(-1)!.id}`);
  if (failed) process.exitCode = 1;
}

run()
  .catch((error: unknown) => {
    // 연결 비밀번호나 서명 URL이 포함될 수 있어 오류 본문은 출력하지 않는다.
    console.error(error instanceof Error && (error.message.startsWith("--limit") || error.message.startsWith("FFmpeg"))
      ? error.message
      : "썸네일 생성 작업을 시작하지 못했어요");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
