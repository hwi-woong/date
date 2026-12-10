import { useId } from "react";

/** hilog 앱 아이콘: 그라데이션 라운드 사각형 + 하트 */
export function LogoMark({ size = 80 }: { size?: number }) {
  if (isChristmasSeason())
    return (
      <span className="logomark-wrap" style={{ width: size, height: size }}>
        <LogoMarkSvg size={size} />
        <SantaHat className="logomark-hat" />
      </span>
    );
  return <LogoMarkSvg size={size} />;
}

function LogoMarkSvg({ size }: { size: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="hilog">
      <defs>
        <radialGradient id={`${id}-g`} cx="25%" cy="105%" r="130%">
          <stop offset="0%" stopColor="#ffd776" />
          <stop offset="25%" stopColor="#f9873a" />
          <stop offset="50%" stopColor="#e8336f" />
          <stop offset="75%" stopColor="#b62fbf" />
          <stop offset="100%" stopColor="#5a4fe0" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" rx="26" fill={`url(#${id}-g)`} />
      {/* 하트: 둘의 기록 */}
      <path
        d="M50 76 C 30 62, 22 51, 22 40 C 22 31, 29 25, 37 25 C 43 25, 47.5 28.5, 50 33 C 52.5 28.5, 57 25, 63 25 C 71 25, 78 31, 78 40 C 78 51, 70 62, 50 76 Z"
        fill="none"
        stroke="#fff"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <circle cx="78" cy="22" r="5" fill="#fff" />
    </svg>
  );
}

/** 12월에만 로고에 산타 모자 */
export const isChristmasSeason = (d = new Date()) => d.getMonth() === 11;

/** 산타 모자 (빨간 고깔 + 흰 털 테두리 + 방울) */
export function SantaHat({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 52" aria-hidden>
      <path d="M8 40 C 12 22, 24 8, 40 6 C 50 5, 57 12, 58 22 C 52 16, 46 15, 42 18 C 46 26, 48 33, 50 40 Z" fill="#e3263c" />
      <path d="M40 6 C 48 5.5, 54 10, 56 17 C 50 13, 45 12.5, 41.5 15 Z" fill="#b8172b" opacity="0.6" />
      <rect x="4" y="36" width="50" height="12" rx="6" fill="#fff" stroke="#f0e6e6" strokeWidth="1" />
      <circle cx="58" cy="24" r="6" fill="#fff" stroke="#f0e6e6" strokeWidth="1" />
    </svg>
  );
}

export function Wordmark({ size = 48 }: { size?: number }) {
  return (
    <h1 className="wordmark" style={{ fontSize: size }}>
      {isChristmasSeason() && <SantaHat className="wordmark-hat" />}
      hilog
    </h1>
  );
}
