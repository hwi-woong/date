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

export type Celebration = { kind: "anniv" | "bday"; label: string };

/** 그날의 기념일·생일 목록 */
export function celebrationsOn(couple: Couple | null, ymd: string): Celebration[] {
  if (!couple) return [];
  const out: Celebration[] = [];
  const a = couple.startDate ? anniversaryOn(couple.startDate, ymd) : null;
  if (a) out.push({ kind: "anniv", label: a });
  for (const m of couple.members) if (m.birthday === ymd.slice(5)) out.push({ kind: "bday", label: `${m.nickname} 생일` });
  return out;
}
