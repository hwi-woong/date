import { useEffect, useRef, useState } from "react";
import type { Post } from "../lib/api";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/gif": "gif",
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
};

/**
 * 게시물 공유: 창을 열면 사진·영상을 먼저 받아 두고,
 * "보내기"를 누르면 바로 휴대폰 공유 메뉴(카카오톡·인스타그램 등)를 연다.
 * (휴대폰은 누른 직후에만 공유 메뉴를 허락해서, 누른 뒤에 받으면 막힘)
 */
export default function ShareSheet({ post, onClose }: { post: Post; onClose: () => void }) {
  const [files, setFiles] = useState<File[] | null>(null);
  const [done, setDone] = useState(0);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      post.media.map(async (m, i) => {
        const r = await fetch(m.url);
        if (!r.ok) throw new Error(String(r.status));
        const blob = await r.blob();
        const type = blob.type || (m.type === "video" ? "video/mp4" : "image/jpeg");
        if (!cancelled) setDone((n) => n + 1);
        return new File([blob], `hilog-${post.date}-${i + 1}.${EXT[type] ?? (m.type === "video" ? "mp4" : "jpg")}`, { type });
      }),
    )
      .then((f) => !cancelled && setFiles(f))
      .catch(() => !cancelled && setError("사진을 받아오지 못했어요. 잠시 후 다시 시도해 주세요."));
    return () => {
      cancelled = true;
      urls.current.forEach(URL.revokeObjectURL);
    };
  }, [post]);

  const canShareFiles = !!files && !!navigator.canShare?.({ files });

  // await 없이 바로 공유 메뉴 열기
  const share = () => {
    if (!files) return;
    navigator.share({ files }).then(onClose, (e: Error) => {
      if (e.name !== "AbortError") setError("공유하지 못했어요. 아래 '사진 저장'으로 저장한 뒤 올려 주세요.");
    });
  };

  const save = () => {
    files?.forEach((f) => {
      const url = URL.createObjectURL(f);
      urls.current.push(url);
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
  };

  const copyCaption = async () => {
    await navigator.clipboard.writeText(post.caption ?? "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const total = post.media.length;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet share-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3 className="sheet-title">공유하기</h3>
        <p className="muted small">
          {files ? `사진·영상 ${total}개 준비됐어요` : error ? "" : `사진·영상 준비 중… (${done}/${total})`}
        </p>
        {files && !canShareFiles && (
          <p className="muted small">이 브라우저는 바로 공유를 지원하지 않아요. 사진을 저장한 뒤 카카오톡·인스타그램에서 올려 주세요.</p>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn primary share-main" disabled={!canShareFiles} onClick={share}>
          카카오톡 · 인스타그램으로 보내기
        </button>
        <div className="share-row">
          <button className="btn" disabled={!files} onClick={save}>사진 저장</button>
          {post.caption && <button className="btn" onClick={copyCaption}>{copied ? "복사됨!" : "글 복사"}</button>}
        </div>
        <p className="muted small">인스타그램에 올릴 때는 '글 복사' 후 붙여넣으면 글도 함께 올릴 수 있어요.</p>
      </div>
    </div>
  );
}
