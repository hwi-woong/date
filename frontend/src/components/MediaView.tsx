import type { Media } from "../lib/api";

/** 게시물의 사진/동영상 캐러셀 (스와이프 = 가로 스크롤 스냅) */
export default function MediaCarousel({ media }: { media: Media[] }) {
  return (
    <div className="carousel">
      {media.map((m) => (
        <div className="carousel-item" key={m.id}>
          {m.type === "video" ? (
            <video src={m.url} controls playsInline preload="metadata" />
          ) : (
            <img src={m.url} alt="" loading="lazy" />
          )}
        </div>
      ))}
      {media.length > 1 && <span className="carousel-count">{media.length}장</span>}
    </div>
  );
}

export function Thumb({ media }: { media?: { url: string; type: string } | null }) {
  if (!media) return <div className="thumb empty" />;
  return media.type === "video" ? (
    <video className="thumb" src={`${media.url}#t=0.1`} muted preload="metadata" />
  ) : (
    <img className="thumb" src={media.url} alt="" loading="lazy" />
  );
}
