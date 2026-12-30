import type { Couple } from "./api";

const dayNum = (ymd: string) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) / 86400000;

/** 사귄 날을 1일로 셀 때 그날이 기념일이면 이름 (서버 알림과 같은 규칙) */
export function anniversaryOn(startDate: string, ymd: string) {
  const days = dayNum(ymd) - dayNum(startDate) + 1;
  if (days < 2) return null;
  const years = +ymd.slice(0, 4) - +startDate.slice(0, 4);
  if (years > 0 && ymd.slice(5) === startDate.slice(5)) return `${years}주년`;
  if (days % 100 === 0) return `${days}일`;
  return null;
}

/** 커플이 자주 챙기는 날 (월-일 → 이름·짧은 이름·이모지) */
export const COUPLE_DAYS: Record<string, { name: string; short: string; emoji: string }> = {
  "01-01": { name: "새해 첫날", short: "새해", emoji: "🎉" },
  "01-14": { name: "다이어리데이", short: "다이어리", emoji: "📔" },
  "02-14": { name: "발렌타인데이", short: "발렌타인", emoji: "🍫" },
  "03-14": { name: "화이트데이", short: "화이트", emoji: "🍬" },
  "05-14": { name: "로즈데이", short: "로즈", emoji: "🌹" },
  "06-14": { name: "키스데이", short: "키스", emoji: "💋" },
  "07-14": { name: "실버데이", short: "실버", emoji: "💍" },
  "08-14": { name: "그린데이", short: "그린", emoji: "🌿" },
  "09-14": { name: "포토데이", short: "포토", emoji: "📸" },
  "10-14": { name: "와인데이", short: "와인", emoji: "🍷" },
  "11-11": { name: "빼빼로데이", short: "빼빼로", emoji: "🥢" },
  "11-14": { name: "무비데이", short: "무비", emoji: "🎬" },
  "12-14": { name: "허그데이", short: "허그", emoji: "🤗" },
  "12-24": { name: "크리스마스 이브", short: "이브", emoji: "🎄" },
  "12-25": { name: "크리스마스", short: "크리스마스", emoji: "🎅" },
};

/** label: 캘린더 칸에 쓰는 짧은 이름, name: 배너·날짜 창에 쓰는 이름 */
export type Celebration = { kind: "anniv" | "bday" | "day"; label: string; name: string };

/** 그날의 기념일·생일 목록 */
export function celebrationsOn(couple: Couple | null, ymd: string): Celebration[] {
  if (!couple) return [];
  const out: Celebration[] = [];
  const a = couple.startDate ? anniversaryOn(couple.startDate, ymd) : null;
  if (a) out.push({ kind: "anniv", label: a, name: `우리 ${a}` });
  for (const m of couple.members)
    if (m.birthday === ymd.slice(5)) out.push({ kind: "bday", label: `${m.nickname} 생일`, name: `${m.nickname} 생일` });
  const day = COUPLE_DAYS[ymd.slice(5)];
  if (day) out.push({ kind: "day", label: day.short, name: `${day.name} ${day.emoji}` });
  return out;
}
