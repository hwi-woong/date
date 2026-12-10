const MAX_DIMENSION = 320;
const FRAME_TIMEOUT = 3000;

function waitForFrame(media: HTMLImageElement | HTMLVideoElement, event: "load" | "loadeddata", url: string) {
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timeout);
      media.removeEventListener(event, ready);
      media.removeEventListener("error", failed);
      if (error) reject(error);
      else resolve();
    };
    const ready = () => finish();
    const failed = () => finish(new Error("미리보기를 읽을 수 없어요"));
    const timeout = setTimeout(failed, FRAME_TIMEOUT);
    media.addEventListener(event, ready);
    media.addEventListener("error", failed);
    media.src = url;
  });
}

export async function createThumbnail(file: File): Promise<Blob | null> {
  const isVideo = file.type.startsWith("video/");
  if (!isVideo && !file.type.startsWith("image/")) return null;

  const url = URL.createObjectURL(file);
  const media = isVideo ? document.createElement("video") : new Image();
  const canvas = document.createElement("canvas");
  try {
    if (media instanceof HTMLVideoElement) {
      media.muted = true;
      media.playsInline = true;
      media.preload = "auto";
      await waitForFrame(media, "loadeddata", url);
    } else {
      await waitForFrame(media, "load", url);
    }
    const [width, height] = media instanceof HTMLVideoElement
      ? [media.videoWidth, media.videoHeight]
      : [media.naturalWidth, media.naturalHeight];
    if (!width || !height) return null;

    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(media, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.78));
  } catch {
    return null;
  } finally {
    media.removeAttribute("src");
    if (media instanceof HTMLVideoElement) media.load();
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}
