import { viewUrls } from "./storage.js";

export type StoredMedia = { key: string; type: string; hasThumbnail: boolean };

export const THUMBNAIL_MAX_BYTES = 512 * 1024;
export const thumbnailKey = (key: string) => `${key}.thumb.jpg`;
export const thumbnailSelect = { key: true, type: true, hasThumbnail: true } as const;

function previewKey(media: StoredMedia) {
  return media.hasThumbnail ? thumbnailKey(media.key) : media.key;
}

export function signPreviews(media: StoredMedia[]) {
  return viewUrls(media.map(previewKey));
}

export function mediaPreview(media: StoredMedia, urls: Map<string, string>) {
  const url = urls.get(previewKey(media));
  return url ? { url, type: media.hasThumbnail ? "image" : media.type, sourceType: media.type } : null;
}

function posterKey(media: StoredMedia) {
  return media.type === "video" && media.hasThumbnail ? thumbnailKey(media.key) : undefined;
}

export function signMedia(media: StoredMedia[]) {
  return viewUrls(media.flatMap((m) => {
    const poster = posterKey(m);
    return poster ? [m.key, poster] : [m.key];
  }));
}

export function mediaView<T extends StoredMedia>({ key, hasThumbnail, ...media }: T, urls: Map<string, string>) {
  const poster = posterKey({ key, hasThumbnail, type: media.type });
  return { ...media, url: urls.get(key) ?? "", ...(poster && { posterUrl: urls.get(poster) }) };
}
