import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { API_BASE, api, getAccessToken } from "./api";
import { useAuth } from "./auth";

/** 서버가 보내는 실시간 이벤트 (+ 재연결 시 "reconnect") */
export type RealtimeEvent = { type: string; data: any };
type Listener = (e: RealtimeEvent) => void;

type RealtimeState = {
  unread: number;
  setUnread: (n: number) => void;
  /** 새 알림 수 (좋아요·댓글·새 추억·새 일정) */
  activityUnread: number;
  setActivityUnread: (n: number) => void;
  subscribe: (fn: Listener) => () => void;
};

const Ctx = createContext<RealtimeState | null>(null);

/** fetch 스트림으로 SSE 읽기 (Authorization 헤더를 쓰기 위해 EventSource 대신) */
async function readStream(signal: AbortSignal, onEvent: (e: RealtimeEvent) => void) {
  const token = await getAccessToken();
  const res = await fetch(`${API_BASE}/api/messages/stream`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
    signal,
  });
  if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buf += value;
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      let type = "message";
      let data = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) type = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (data) onEvent({ type, data: JSON.parse(data) });
    }
  }
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  const [activityUnread, setActivityUnread] = useState(0);
  const listeners = useRef(new Set<Listener>());
  // 화면에서 "읽음"으로 지운 시각: 그보다 먼저 시작된 개수 요청 결과는 무시 (경쟁 상태 방지)
  const clearedAt = useRef({ dm: 0, activity: 0 });
  const clearUnread = useCallback((n: number) => {
    if (n === 0) clearedAt.current.dm = Date.now();
    setUnread(n);
  }, []);
  const clearActivity = useCallback((n: number) => {
    if (n === 0) clearedAt.current.activity = Date.now();
    setActivityUnread(n);
  }, []);
  const enabled = Boolean(user?.coupleId && user.profileDone);

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => void listeners.current.delete(fn);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    // 앱이 백그라운드로 가면 실시간 연결을 끊는다.
    // (아이폰은 백그라운드에서도 연결이 살아 있는 것처럼 보여, 서버가 "앱 보는 중"으로 알고 알림을 안 보냄)
    let conn: AbortController | null = null;
    const visible = () => document.visibilityState === "visible";
    let wake: (() => void) | null = null;
    const onVisibility = () => {
      if (!visible()) conn?.abort();
      else wake?.();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onVisibility);
    const untilVisible = () =>
      visible() ? Promise.resolve() : new Promise<void>((r) => (wake = () => { wake = null; r(); }));
    const emit = (e: RealtimeEvent) => listeners.current.forEach((fn) => fn(e));
    const refreshUnread = () => {
      const started = Date.now();
      api.get<{ count: number }>("/messages/unread-count")
        .then((r) => clearedAt.current.dm < started && setUnread(r.count))
        .catch(() => {});
      api.get<{ count: number }>("/activity/unread-count")
        .then((r) => clearedAt.current.activity < started && setActivityUnread(r.count))
        .catch(() => {});
    };

    (async () => {
      let delay = 1000;
      let first = true;
      while (!ctrl.signal.aborted) {
        await untilVisible();
        if (ctrl.signal.aborted) break;
        conn = new AbortController();
        const stop = () => conn?.abort();
        ctrl.signal.addEventListener("abort", stop);
        try {
          refreshUnread();
          if (!first) emit({ type: "reconnect", data: null });
          first = false;
          await readStream(conn.signal, (e) => {
            delay = 1000;
            if (e.type === "message" && e.data.senderId !== user!.id) setUnread((n) => n + 1);
            if (e.type === "activity" && e.data.actorId !== user!.id) setActivityUnread((n) => n + 1);
            emit(e);
          });
        } catch {
          /* 끊김 → 재시도 */
        } finally {
          ctrl.signal.removeEventListener("abort", stop);
        }
        if (ctrl.signal.aborted) break;
        if (!visible()) {
          delay = 1000; // 다시 보이면 바로 연결
          continue;
        }
        await new Promise((r) => setTimeout(r, delay));
        delay = Math.min(delay * 2, 30_000);
      }
    })();
    return () => {
      ctrl.abort();
      wake?.();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onVisibility);
    };
  }, [enabled, user?.id]);

  return <Ctx.Provider value={{ unread, setUnread: clearUnread, activityUnread, setActivityUnread: clearActivity, subscribe }}>{children}</Ctx.Provider>;
}

export function useRealtime() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useRealtime must be used within RealtimeProvider");
  return ctx;
}
