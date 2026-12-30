import { useState, type UIEvent } from "react";
import type { Media, MediaPreview } from "../lib/api";

/** 게시물의 사진/동영상 캐러셀 (스와이프 = 가로 스크롤 스냅), 아래 점으로 몇 번째인지 표시 */
export default function MediaCarousel({ media }: { media: Media[] }) {
  const [index, setIndex] = useState(0);
  const total = media.length;
  const current = Math.min(index, Math.max(total - 1, 0));

  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const { scrollLeft, clientWidth } = e.currentTarget;
    if (!clientWidth) return; // 화면에 안 보이는 동안에는 계산하지 않음
    // 아이폰은 끝에서 튕기며 범위를 벗어날 수 있어 0~마지막으로 제한
    setIndex(Math.min(Math.max(Math.round(scrollLeft / clientWidth), 0), total - 1));
  };

  return (
    <div className="carousel-wrap">
      <div className="carousel" onScroll={onScroll}>
        {media.map((m) => (
          <div className="carousel-item" key={m.id}>
            {m.type === "video" ? (
              <video src={m.url} poster={m.posterUrl} controls playsInline preload="none" />
            ) : (
              <img src={m.url} alt="" loading="lazy" decoding="async" />
            )}
          </div>
        ))}
      </div>
      {total > 1 && (
        <>
          <span className="carousel-count" aria-label={`${total}장 중 ${current + 1}번째`}>{current + 1}/{total}</span>
          <div className="carousel-dots" aria-hidden="true">
            {media.map((m, i) => (
              <span key={m.id} className={i === current ? "on" : ""} />
            ))}
          </div>
        </>
      )}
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
