import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type Couple, type Message, type User } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useRealtime } from "../lib/realtime";
import { uploadMedia } from "../lib/upload";
import Avatar from "../components/Avatar";
import { CameraIcon, PaletteIcon, PhoneIcon, SendArrow } from "../components/Icons";
import DmThemeSheet from "../components/DmThemeSheet";
import { dmThemeStyle, loadDmTheme, saveDmTheme, type DmTheme } from "../lib/dmTheme";
import { useChatInput } from "../lib/useChatInput";

const PAGE = 30;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const w = "일월화수목금토"[d.getDay()];
  const time = d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${w}) ${time}`;
}

/** 날짜가 바뀌거나 1시간 이상 비면 구분선 */
const needsDivider = (prev: Message | undefined, cur: Message) =>
  !prev ||
  new Date(prev.createdAt).toDateString() !== new Date(cur.createdAt).toDateString() ||
  new Date(cur.createdAt).getTime() - new Date(prev.createdAt).getTime() > 3600_000;

export default function DmPage() {
  const { user } = useAuth();
  const [theme, setTheme] = useState<DmTheme>(() => (user ? loadDmTheme(user.id) : { kind: "color", id: "white" }));
  const [themeOpen, setThemeOpen] = useState(false);
  const { subscribe, setUnread } = useRealtime();
  const navigate = useNavigate();
  const [partner, setPartner] = useState<User | null | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [sending, setSending] = useState<number | null>(null); // 업로드 진행률
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stickBottom = useRef(true);
  const restoreFrom = useRef<number | null>(null);
  const loadedOnce = useRef(false);

  const markRead = useCallback(() => {
    if (document.visibilityState !== "visible") return;
    api.post("/messages/read").catch(() => {});
    setUnread(0);
  }, [setUnread]);

  const loadLatest = useCallback(async () => {
    const r = await api.get<{ items: Message[]; hasMore: boolean }>(`/messages?limit=${PAGE}`);
    stickBottom.current = true;
    setMessages((prev) => {
      // 재연결 시: 이미 있는 이전 메시지는 유지하고 최신 페이지로 합치기
      const byId = new Map(prev.map((m) => [m.id, m]));
      for (const m of r.items) byId.set(m.id, m);
      return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
    if (!loadedOnce.current) setHasMore(r.hasMore); // 재연결 때는 이전 페이지 상태 유지
    loadedOnce.current = true;
    markRead();
  }, [markRead]);

  useEffect(() => {
    api.get<Couple>("/couple").then((c) => setPartner(c.members.find((m) => m.id !== user?.id) ?? null));
    loadLatest();
  }, [loadLatest, user?.id]);

  // 실시간 이벤트
  useEffect(
    () =>
      subscribe(({ type, data }) => {
        if (type === "message") {
          const m = data as Message;
          stickBottom.current = isNearBottom();
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
          if (m.senderId !== user?.id) markRead();
        } else if (type === "read" && data.readerId !== user?.id) {
          setMessages((prev) => prev.map((m) => (m.senderId === user?.id && !m.readAt ? { ...m, readAt: data.at } : m)));
        } else if (type === "heart") {
          setMessages((prev) => prev.map((m) => (m.id === data.id ? { ...m, hearted: data.hearted } : m)));
        } else if (type === "unsend") {
          setMessages((prev) => prev.filter((m) => m.id !== data.id));
        } else if (type === "reconnect") {
          loadLatest();
        }
      }),
    [subscribe, user?.id, markRead, loadLatest],
  );

  useEffect(() => {
    document.addEventListener("visibilitychange", markRead);
    return () => document.removeEventListener("visibilitychange", markRead);
  }, [markRead]);

  const isNearBottom = () => {
    const el = listRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  // 새 메시지 → 아래로, 이전 메시지 불러오기 → 위치 유지
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (restoreFrom.current != null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
    } else if (stickBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const loadOlder = async () => {
    const el = listRef.current;
    if (!hasMore || !messages[0] || !el) return;
    const r = await api.get<{ items: Message[]; hasMore: boolean }>(`/messages?limit=${PAGE}&before=${messages[0].id}`);
    restoreFrom.current = el.scrollHeight - el.scrollTop;
    stickBottom.current = false;
    setMessages((prev) => [...r.items.reverse(), ...prev]);
    setHasMore(r.hasMore);
  };

  const send = async (body: object) => {
    setError("");
    stickBottom.current = true;
    const m = await api.post<Message>("/messages", body);
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
  };

  const { text, setText, submit, inputProps } = useChatInput(async (t) => {
    try {
      await send({ text: t });
    } catch (err) {
      setText(t);
      setError((err as Error).message);
    }
  });

  const sendFile = async (file: File | undefined) => {
    if (!file) return;
    setSending(0);
    try {
      const [media] = await uploadMedia([file], setSending);
      await send({ media });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const toggleHeart = async (m: Message) => {
    if (m.senderId === user?.id) return;
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, hearted: !x.hearted } : x)));
    await api.post(`/messages/${m.id}/heart`).catch(() => {});
  };

  const unsend = async (m: Message) => {
    setSelected(null);
    await api.del(`/messages/${m.id}`);
    setMessages((prev) => prev.filter((x) => x.id !== m.id));
  };


  const themeView = dmThemeStyle(theme);

  return (
    <div className="dm">
      <header className="dm-head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="뒤로">‹</button>
        {partner && <Avatar user={partner} size={32} />}
        <div className="dm-head-text">
          <strong>{partner?.nickname ?? "우리 대화"}</strong>
          {partner?.handle && <span className="muted small">@{partner.handle}</span>}
        </div>
        <button className="icon-btn dm-theme-btn" onClick={() => setThemeOpen(true)} aria-label="채팅방 배경 바꾸기">
          <PaletteIcon size={23} />
        </button>
        {partner &&
          (partner.phone ? (
            <a className="icon-btn dm-call" href={`tel:${partner.phone}`} aria-label={`${partner.nickname}님에게 전화하기`}>
              <PhoneIcon size={24} />
            </a>
          ) : (
            <button
              className="icon-btn dm-call off"
              onClick={() => alert(`${partner.nickname}님이 아직 전화번호를 입력하지 않았어요.
프로필 편집에서 전화번호를 넣으면 여기서 바로 전화할 수 있어요.`)}
              aria-label="전화하기 (번호 없음)"
            >
              <PhoneIcon size={24} />
            </button>
          ))}
      </header>

      <div
        className={`dm-list ${themeView.dark ? "dark" : ""} ${themeView.photo ? "photo" : ""} ${theme.kind === "color" && theme.id !== "white" ? "tinted" : ""}`}
        style={themeView.style}
        ref={listRef}
        onScroll={(e) => e.currentTarget.scrollTop < 40 && loadOlder()}
        onClick={() => setSelected(null)}
      >
        {partner === null && (
          <div className="empty-state">
            <p>연인이 합류하면 대화를 시작할 수 있어요</p>
            <Link className="btn" to="/me">초대 코드 보기</Link>
          </div>
        )}
        {partner && messages.length === 0 && (
          <div className="empty-state">
            {partner && <Avatar user={partner} size={72} />}
            <p>{partner.nickname}님에게 첫 메시지를 보내보세요 💌</p>
          </div>
        )}

        {messages.map((m, i) => {
          const mine = m.senderId === user?.id;
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const lastOfGroup = !next || next.senderId !== m.senderId || needsDivider(m, next);
          return (
            <div key={m.id}>
              {needsDivider(prev, m) && <div className="dm-divider">{dayLabel(m.createdAt)}</div>}
              <div className={`dm-row ${mine ? "mine" : "theirs"}`}>
                {!mine && <span className="dm-avatar">{lastOfGroup && partner && <Avatar user={partner} size={28} />}</span>}
                <div
                  className={`bubble-wrap ${m.hearted ? "has-heart" : ""}`}
                  onDoubleClick={() => toggleHeart(m)}
                  onClick={(e) => {
                    if (!mine) return;
                    e.stopPropagation();
                    setSelected(selected === m.id ? null : m.id);
                  }}
                >
                  {mine && !m.readAt && <span className="dm-unread">1</span>}
                  <Bubble m={m} mine={mine} />
                  {m.hearted && <span className="bubble-heart">❤️</span>}
                </div>
              </div>
              {selected === m.id && (
                <div className="dm-actions">
                  <button className="link-btn danger small" onClick={() => unsend(m)}>보내기 취소</button>
                </div>
              )}
            </div>
          );
        })}
        {sending !== null && <div className="dm-row mine"><div className="bubble mine pending">보내는 중… {sending}%</div></div>}
      </div>

      {partner && (
        <form className="dm-composer" onSubmit={submit}>
          <button type="button" className="dm-photo" onClick={() => fileRef.current?.click()} disabled={sending !== null} aria-label="사진·동영상 보내기">
            <CameraIcon size={20} />
          </button>
          <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={(e) => sendFile(e.target.files?.[0])} />
          <input
            className="dm-input"
            placeholder="메시지 보내기…"
            {...inputProps}
            maxLength={2000}
            enterKeyHint="send"
          />
          <button className={`dm-send ${text.trim() ? "ready" : ""}`} disabled={!text.trim()} aria-label="보내기">
            <SendArrow size={18} />
          </button>
        </form>
      )}
      {error && <p className="error dm-error">{error}</p>}
      {themeOpen && user && (
        <DmThemeSheet
          value={theme}
          onChange={(t) => {
            const ok = saveDmTheme(user.id, t);
            if (ok) setTheme(t);
            return ok;
          }}
          onClose={() => setThemeOpen(false)}
        />
      )}
    </div>
  );
}

function Bubble({ m, mine }: { m: Message; mine: boolean }) {
  if (m.media)
    return m.media.type === "video" ? (
      <video className="bubble-media" src={m.media.url} controls playsInline preload="metadata" />
    ) : (
      <img className="bubble-media" src={m.media.url} alt="" loading="lazy" />
    );
  if (m.post)
    return (
      <Link to={`/posts/${m.post.id}`} className="bubble-post" onClick={(e) => e.stopPropagation()}>
        {m.post.thumb &&
          (m.post.thumb.type === "video" ? (
            <video src={`${m.post.thumb.url}#t=0.1`} muted preload="metadata" />
          ) : (
            <img src={m.post.thumb.url} alt="" loading="lazy" />
          ))}
        <span className="bubble-post-text">{m.post.caption || "우리의 추억"}</span>
      </Link>
    );
  if (!m.text) return <div className={`bubble ${mine ? "mine" : ""} muted`}>삭제된 게시물이에요</div>;
  return <div className={`bubble ${mine ? "mine" : ""}`}>{m.text}</div>;
}
