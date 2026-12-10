/**
 * 사진·영상 저장소.
 * - SUPABASE_* 환경변수가 있으면 Supabase Storage (비공개 버킷 + 서명 URL)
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
  readonly kind: "supabase" | "r2" | "local";
  presignUpload(key: string, contentType: string, size: number): Promise<string>;
  viewUrl(key: string): Promise<string>;
  viewUrls?(keys: string[]): Promise<Map<string, string>>;
  remove(key: string): Promise<void>;
}

/* ───────── Supabase Storage ───────── */
function supabaseStorage(): Storage {
  const base = process.env.SUPABASE_URL!.replace(/\/$/, "") + "/storage/v1";
  const bucket = process.env.SUPABASE_BUCKET || "media";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  // 새 비밀 키(sb_secret_...)는 apikey 헤더로만, 예전 service_role(JWT) 키는 Authorization에도
  const headers: Record<string, string> = {
    apikey: key,
    "content-type": "application/json",
    ...(key.startsWith("eyJ") ? { authorization: `Bearer ${key}` } : {}),
  };
  const call = async <T = Record<string, string>>(method: string, p: string, body?: unknown): Promise<T> => {
    const r = await fetch(base + p, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error(`storage ${r.status}: ${await r.text()}`);
    return r.json() as Promise<T>;
  };
  const enc = (key: string) => key.split("/").map(encodeURIComponent).join("/");
  // 같은 6시간 창 안에서는 같은 URL을 돌려줘 브라우저 캐시가 먹도록
  const cache = new Map<string, { url: string; until: number }>();
  const expiresIn = (2 * WINDOW_MS) / 1000;
  const cachedUrl = (key: string) => {
    const hit = cache.get(key);
    return hit && Date.now() < hit.until ? hit.url : undefined;
  };
  const remember = (key: string, signedURL: string) => {
    const url = base + signedURL;
    if (cache.size >= 5000) cache.clear();
    cache.set(key, { url, until: windowStart() + WINDOW_MS });
    return url;
  };
  return {
    kind: "supabase",
    presignUpload: async (key) => {
      // 크기·형식 제한은 버킷 설정(파일 크기 제한, 허용 MIME)으로 강제
      const { url } = await call("POST", `/object/upload/sign/${bucket}/${enc(key)}`, {});
      return base + url;
    },
    viewUrl: async (key) => {
      const hit = cachedUrl(key);
      if (hit) return hit;
      const { signedURL } = await call("POST", `/object/sign/${bucket}/${enc(key)}`, { expiresIn });
      return remember(key, signedURL);
    },
    viewUrls: async (keys) => {
      const urls = new Map<string, string>();
      const missing = keys.filter((key) => {
        const url = cachedUrl(key);
        if (url) urls.set(key, url);
        return !url;
      });
      const requests = [];
      const batchSize = 100;
      for (let i = 0; i < missing.length; i += batchSize) {
        const paths = missing.slice(i, i + batchSize);
        requests.push(call<{ path: string; signedURL?: string }[]>("POST", `/object/sign/${bucket}`, { expiresIn, paths }));
      }
      for (const batch of await Promise.all(requests)) {
        for (const { path, signedURL } of batch) {
          if (signedURL) urls.set(path, remember(path, signedURL));
        }
      }
      return urls;
    },
    remove: async (key) => {
      await call("DELETE", `/object/${bucket}`, { prefixes: [key] });
    },
  };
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
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? supabaseStorage()
    : process.env.R2_BUCKET && process.env.R2_ACCOUNT_ID
      ? r2Storage()
      : localStorage();

export async function viewUrls(keys: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(keys)];
  if (unique.length === 1) return new Map([[unique[0], await storage.viewUrl(unique[0])]]);
  if (storage.viewUrls) return storage.viewUrls(unique);
  return new Map(await Promise.all(unique.map(async (key) => [key, await storage.viewUrl(key)] as const)));
}

const MB = 1024 * 1024;
/** Supabase 무료 플랜은 파일당 50MB까지 */
export const MEDIA_LIMITS =
  storage.kind === "supabase" ? { image: 30 * MB, video: 50 * MB } : { image: 30 * MB, video: 500 * MB };

/* ───────── 프로필 사진 ─────────
 * DB에는 "/api/avatars/<userId>/<파일>" 경로를 저장하고,
 * 이 경로가 저장소의 서명된 URL로 리다이렉트합니다 (img 태그는 토큰을 보낼 수 없으므로).
 */
export const avatarPath = (key: string) => `/api/${key}`;
export const avatarKeyOf = (url: string | null) => (url?.startsWith("/api/avatars/") ? url.slice(5) : null);
