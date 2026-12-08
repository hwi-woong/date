import type { Response } from "express";

/**
 * 커플 단위 실시간 이벤트 (Server-Sent Events).
 * 서버 한 대 기준 메모리 허브. 서버를 여러 대로 늘리면 Redis / Postgres LISTEN 으로 바꿔야 한다.
 */
type Client = { userId: string; res: Response };
const rooms = new Map<string, Set<Client>>();

export function subscribe(coupleId: string, userId: string, res: Response) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  res.write("retry: 3000\n\n");

  const client: Client = { userId, res };
  const room = rooms.get(coupleId) ?? new Set<Client>();
  room.add(client);
  rooms.set(coupleId, room);

  // 프록시가 연결을 끊지 않도록 주기적으로 신호
  const ping = setInterval(() => res.write(": ping\n\n"), 25_000);
  res.on("close", () => {
    clearInterval(ping);
    room.delete(client);
    if (room.size === 0) rooms.delete(coupleId);
  });
}

/** 지금 앱을 열어 둔(실시간 연결 중인) 사용자인지 */
export function isOnline(coupleId: string, userId: string) {
  for (const c of rooms.get(coupleId) ?? []) if (c.userId === userId) return true;
  return false;
}

export function publish(coupleId: string, event: string, data: unknown) {
  const room = rooms.get(coupleId);
  if (!room) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of room) c.res.write(payload);
}
