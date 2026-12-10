import type { Media, MediaPreview } from "../lib/api";

/** 게시물의 사진/동영상 캐러셀 (스와이프 = 가로 스크롤 스냅) */
export default function MediaCarousel({ media }: { media: Media[] }) {
  return (
    <div className="carousel">
      {media.map((m) => (
        <div className="carousel-item" key={m.id}>
          {m.type === "video" ? (
            <video src={m.url} poster={m.posterUrl} controls playsInline preload="none" />
          ) : (
            <img src={m.url} alt="" loading="lazy" decoding="async" />
          )}
        </div>
      ))}
      {media.length > 1 && <span className="carousel-count">{media.length}장</span>}
    </div>
  );
}

export function Thumb({ media }: { media?: MediaPreview | null }) {
  if (!media) return <div className="thumb empty" />;
  return media.type === "video" ? (
    <span className="thumb video-placeholder" aria-hidden="true"><span>▶</span></span>
  ) : (
    <img className="thumb" src={media.url} alt="" loading="lazy" decoding="async" />
  );
}
