import { api } from "./api";
import { createThumbnail } from "./thumbnail";

type Presigned = { key: string; type: "image" | "video"; uploadUrl: string; thumbnailUploadUrl?: string };

/** 파일 하나를 서명된 URL로 업로드 (진행률 콜백) */
export function putFile(url: string, file: Blob, onProgress: (loaded: number) => void, timeout = 0) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.timeout = timeout;
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("업로드에 실패했어요")));
    xhr.onerror = () => reject(new Error("네트워크 오류로 업로드에 실패했어요"));
    xhr.ontimeout = () => reject(new Error("업로드 시간이 초과됐어요"));
    xhr.send(file);
  });
}

/**
 * 사진·영상을 저장소에 직접 올리고 { key, type } 목록을 돌려준다.
 * 진행률은 전체 바이트 기준 0~100.
 */
export async function uploadMedia(files: File[], onProgress: (pct: number) => void, makeThumbnails = false) {
  const thumbnails: (Blob | null)[] = [];
  if (makeThumbnails) {
    // 고해상도 사진 여러 장을 동시에 디코딩하지 않는다.
    for (const file of files) thumbnails.push(await createThumbnail(file));
  }
  const presigned = await api.post<Presigned[]>("/uploads/presign", {
    files: files.map((f, i) => ({ name: f.name, type: f.type, size: f.size, thumbnailSize: thumbnails[i]?.size })),
  });
  const total = files.reduce((n, f) => n + f.size, 0) || 1;
  const loaded = files.map(() => 0);
  const hasThumbnail = files.map(() => false);
  const report = () => onProgress(Math.min(99, Math.round((loaded.reduce((a, b) => a + b, 0) / total) * 100)));

  // 동시에 3개씩
  const queue = presigned.map((p, i) => ({ p, i }));
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { p, i } = job;
      await putFile(p.uploadUrl, files[i], (n) => {
        loaded[i] = n;
        report();
      });
      loaded[i] = files[i].size;
      report();
      const thumbnail = thumbnails[i];
      if (thumbnail && p.thumbnailUploadUrl) {
        hasThumbnail[i] = await putFile(p.thumbnailUploadUrl, thumbnail, () => {}, 8000).then(
          () => true,
          () => false,
        );
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return presigned.map(({ key, type }, i) => ({ key, type, ...(hasThumbnail[i] && { hasThumbnail: true }) }));
}

/** 프로필 사진 업로드 → 저장소 key (PATCH /auth/me { avatarKey } 로 적용) */
export async function uploadAvatar(file: File) {
  const { key, uploadUrl } = await api.post<{ key: string; uploadUrl: string }>("/uploads/avatar", { type: file.type, size: file.size });
  await putFile(uploadUrl, file, () => {});
  return key;
}
