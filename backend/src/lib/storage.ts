/**
 * 사진·영상 저장소.
 * - R2_* 환경변수가 있으면 Cloudflare R2 (S3 호환, 비공개 버킷 + 서명 URL)
 * - 없으면 backend/uploads 폴더 (개발용, 같은 방식의 서명 URL)
 * 브라우저는 서명된 업로드 URL로 서버를 거치지 않고 바로 PUT 한다.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "uploads");
const SECRET = process.env.JWT_SECRET ?? "dev-secret";

/** 조회 URL은 6시간 단위로 고정해 브라우저 캐시가 먹도록 (유효 6~12시간) */
const WINDOW_MS = 6 * 60 * 60 * 1000;
const windowStart = () => Math.floor(Date.now() / WINDOW_MS) * WINDOW_MS;
const UPLOAD_TTL_S = 15 * 60;

export interface Storage {
  readonly kind: "r2" | "local";
  presignUpload(key: string, contentType: string, size: number): Promise<string>;
  viewUrl(key: string): Promise<string>;
  remove(key: string): Promise<void>;
}

/* ───────── Cloudflare R2 ───────── */
function r2Storage(): Storage {
  const bucket = process.env.R2_BUCKET!;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
    forcePathStyle: true,
    // 최신 SDK의 기본 체크섬 헤더는 브라우저 PUT과 맞지 않으므로 필요할 때만
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return {
    kind: "r2",
    presignUpload: (key, contentType, size) =>
      getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType, ContentLength: size }), {
        expiresIn: UPLOAD_TTL_S,
        signableHeaders: new Set(["content-type"]), // 선언한 파일 형식으로만 업로드 가능
      }),
    viewUrl: (key) =>
      getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), {
        expiresIn: (2 * WINDOW_MS) / 1000,
        signingDate: new Date(windowStart()),
      }),
    remove: async (key) => {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}

/* ───────── 로컬 디스크 (개발용) ───────── */
const hmac = (s: string) => crypto.createHmac("sha256", SECRET).update(s).digest("base64url");
const safeEq = (a: string, b: string) =>
  a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const localSig = {
  upload: (key: string, exp: number, size: number) => hmac(`PUT:${key}:${exp}:${size}`),
  view: (key: string, exp: number) => hmac(`GET:${key}:${exp}`),
  verify: (expected: string, given: unknown, exp: number) =>
    typeof given === "string" && Date.now() < exp && safeEq(expected, given),
};

/** 키가 업로드 폴더 밖으로 나가지 않도록 */
export function localPath(key: string) {
  const full = path.resolve(UPLOAD_DIR, key);
  if (!full.startsWith(UPLOAD_DIR + path.sep)) throw new Error("invalid key");
  return full;
}

function localStorage(): Storage {
  const base = process.env.PUBLIC_API_URL ?? "";
  return {
    kind: "local",
    presignUpload: async (key, _type, size) => {
      const exp = Date.now() + UPLOAD_TTL_S * 1000;
      const q = new URLSearchParams({ key, exp: String(exp), size: String(size), sig: localSig.upload(key, exp, size) });
      return `${base}/api/uploads/local?${q}`;
    },
    viewUrl: async (key) => {
      const exp = windowStart() + 2 * WINDOW_MS;
      const q = new URLSearchParams({ exp: String(exp), sig: localSig.view(key, exp) });
      return `${base}/uploads/${key}?${q}`;
    },
    remove: async (key) => {
      await fs.promises.rm(localPath(key), { force: true });
    },
  };
}

export const storage: Storage =
  process.env.R2_BUCKET && process.env.R2_ACCOUNT_ID ? r2Storage() : localStorage();

/** DB의 media 행에 조회용 url 붙이기 */
export async function withUrls<T extends { key: string }>(media: T[]) {
  return Promise.all(media.map(async ({ key, ...m }) => ({ ...m, url: await storage.viewUrl(key) })));
}

export const MEDIA_LIMITS = { image: 30 * 1024 * 1024, video: 500 * 1024 * 1024 };
