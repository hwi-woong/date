import { useId } from "react";

/** hilog 앱 아이콘: 그라데이션 라운드 사각형 + 하트 */
export function LogoMark({ size = 80 }: { size?: number }) {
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

export function Wordmark({ size = 48 }: { size?: number }) {
  return (
    <h1 className="wordmark" style={{ fontSize: size }}>
      hilog
    </h1>
  );
}
