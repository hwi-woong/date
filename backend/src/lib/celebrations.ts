import { prisma } from "./prisma.js";
import { notifyUsers, type PushPayload } from "./push.js";

/**
 * 기념일·생일 축하 알림.
 * - 100일 단위 (100일, 200일 …), 1주년·2주년 …  → 커플 두 사람 모두에게
 * - 생일 → 본인에게 "생일 축하해요", 연인에게 "오늘은 ○○ 생일이에요"
 * - 새해 첫날·크리스마스 → 연결된 커플 두 사람 모두에게
 * 한국 시간 오전 9시 이후 하루 한 번. 전송 기록(CelebrationLog)으로 중복을 막는다.
 */

/** 모든 커플에게 알림을 보내는 날 (월-일). 다른 날을 추가하려면 여기에 한 줄 더하면 됨 */
const HOLIDAYS: Record<string, { title: string; body: string }> = {
  "01-01": { title: "새해 복 많이 받으세요 🎉", body: "올해도 둘이 함께 행복한 추억을 만들어보세요" },
  "12-25": { title: "메리 크리스마스 🎄", body: "둘이 함께한 크리스마스를 추억으로 남겨보세요" },
};

const SEND_FROM_HOUR_KST = 9;
const CHECK_EVERY_MS = 10 * 60 * 1000;

/** 한국 시간 기준 오늘 날짜와 시각 */
export function kstNow(now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600 * 1000);
  const ymd = k.toISOString().slice(0, 10);
  return { ymd, hour: k.getUTCHours() };
}

const dayNum = (ymd: string) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) / 86400000;

/** 사귄 날을 1일로 셀 때 오늘이 기념일이면 그 이름 (화면의 D+ 계산과 같음) */
export function anniversaryOn(startDate: string, today: string): { days: number; label: string } | null {
  const days = dayNum(today) - dayNum(startDate) + 1;
  if (days < 2) return null;
  const years = +today.slice(0, 4) - +startDate.slice(0, 4);
  if (years > 0 && today.slice(5) === startDate.slice(5)) return { days, label: `${years}주년` };
  if (days % 100 === 0) return { days, label: `${days}일` };
  return null;
}

/** 이미 보낸 축하면 false. 기록을 먼저 남기고 보낸다 (서버 여러 번 실행돼도 한 번만) */
async function claim(key: string) {
  try {
    await prisma.celebrationLog.create({ data: { key } });
    return true;
  } catch {
    return false;
  }
}

export async function runCelebrations(now = new Date()) {
  const { ymd, hour } = kstNow(now);
  if (hour < SEND_FROM_HOUR_KST) return { sent: [] as string[] };
  const sent: string[] = [];
  const send = async (key: string, userIds: string[], payload: PushPayload) => {
    if (!userIds.length || !(await claim(key))) return;
    await notifyUsers(userIds, payload);
    sent.push(key);
  };

  // 기념일
  const couples = await prisma.couple.findMany({
    where: { startDate: { not: null } },
    include: { users: { select: { id: true, nickname: true } } },
  });
  for (const c of couples) {
    const a = anniversaryOn(c.startDate!, ymd);
    if (!a || c.users.length < 2) continue;
    const names = c.users.map((u) => u.nickname).join(" ♥ ");
    await send(`anniv:${c.id}:${ymd}`, c.users.map((u) => u.id), {
      title: `오늘은 우리 ${a.label}이에요`,
      body: `${names}, ${a.label}을 축하해요! 오늘의 추억을 남겨보세요`,
      url: "/",
      tag: `anniv-${ymd}`,
    });
  }

  // 새해 첫날·크리스마스 (사귄 날을 입력하지 않은 커플에게도 보냄)
  const holiday = HOLIDAYS[ymd.slice(5)];
  if (holiday) {
    const all = await prisma.couple.findMany({ select: { id: true, users: { select: { id: true } } } });
    for (const c of all) {
      if (c.users.length < 2) continue;
      await send(`holiday:${c.id}:${ymd}`, c.users.map((u) => u.id), { ...holiday, url: "/", tag: `holiday-${ymd}` });
    }
  }

  // 생일
  const birthdays = await prisma.user.findMany({
    where: { birthday: ymd.slice(5), coupleId: { not: null } },
    select: { id: true, nickname: true, coupleId: true },
  });
  for (const u of birthdays) {
    const year = ymd.slice(0, 4);
    await send(`bday:${u.id}:${year}`, [u.id], {
      title: `생일 축하해요, ${u.nickname}님!`,
      body: "행복한 하루 보내세요. 오늘을 추억으로 남겨보세요",
      url: "/",
      tag: `bday-${u.id}`,
    });
    const partners = await prisma.user.findMany({ where: { coupleId: u.coupleId, id: { not: u.id } }, select: { id: true } });
    await send(`bday-partner:${u.id}:${year}`, partners.map((p) => p.id), {
      title: `오늘은 ${u.nickname}님 생일이에요`,
      body: "생일 축하 메시지를 보내보세요",
      url: "/dm",
      tag: `bday-partner-${u.id}`,
    });
  }
  return { sent };
}

/** 서버가 켜져 있는 동안 10분마다 확인 (Render 무료 서버는 keep-awake 핑으로 깨어 있음) */
export function startCelebrationScheduler() {
  const tick = () =>
    runCelebrations()
      .then(({ sent }) => sent.length && console.log("celebrations sent:", sent.join(", ")))
      .catch((e) => console.warn("celebrations failed", (e as Error).message));
  setTimeout(tick, 15_000);
  setInterval(tick, CHECK_EVERY_MS).unref();
}
