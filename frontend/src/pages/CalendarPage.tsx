import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type CalendarDay, type Couple, type DateEvent, type PostGridItem } from "../lib/api";
import { celebrationsOn, type Celebration } from "../lib/celebrations";
import { HeartOutline } from "../components/Icons";
import { formatKo, monthGrid, toYm, toYmd, today } from "../lib/date";
import { Thumb } from "../components/MediaView";
import EventForm from "../components/EventForm";
import PlaceLink from "../components/PlaceLink";

export default function CalendarPage() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [days, setDays] = useState<Record<string, CalendarDay>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);

  useEffect(() => {
    api.get<Couple>("/couple").then(setCouple).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const r = await api.get<{ days: Record<string, CalendarDay> }>(`/calendar?month=${toYm(month)}`);
    setDays(r.days);
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const [slide, setSlide] = useState<"" | "next" | "prev">("");
  const shift = (n: number) => {
    setSlide(n > 0 ? "next" : "prev");
    setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  };

  // 좌우로 밀어서 달 넘기기 (세로 스크롤은 그대로)
  const drag = useRef<{ x: number; y: number; axis: "x" | "y" | null } | null>(null);
  const swiped = useRef(false);
  const [dragX, setDragX] = useState(0);
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag.current = { x: e.clientX, y: e.clientY, axis: null };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (d.axis === "x") setDragX(dx);
    },
    onPointerUp: () => {
      const d = drag.current;
      drag.current = null;
      if (d?.axis === "x") {
        swiped.current = true; // 손을 뗄 때 날짜가 눌리지 않게
        setTimeout(() => (swiped.current = false), 300);
        if (Math.abs(dragX) > 50) shift(dragX < 0 ? 1 : -1);
      }
      setDragX(0);
    },
    onPointerCancel: () => {
      drag.current = null;
      setDragX(0);
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (swiped.current) {
        swiped.current = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
  };
  const t = today();
  const todays = celebrationsOn(couple, t);

  return (
    <div className="page">
      <header className="cal-head">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label="이전 달">‹</button>
        <h2>
          {month.getFullYear()}년 {month.getMonth() + 1}월
        </h2>
        <button className="icon-btn" onClick={() => shift(1)} aria-label="다음 달">›</button>
      </header>

      {todays.length > 0 && (
        <section className="celebrate">
          <HeartOutline size={28} />
          <div>
            <strong>
              오늘은 {todays.map((c) => c.name).join(" · ")}
            </strong>
            <span>{todays.some((c) => c.kind !== "day") ? "축하해요! " : ""}오늘의 추억을 남겨보세요</span>
          </div>
        </section>
      )}

      <div
        key={toYm(month)}
        className={`cal-grid swipeable ${dragX ? "dragging" : slide ? `slide-${slide}` : ""}`}
        style={dragX ? { transform: `translateX(${dragX * 0.7}px)`, opacity: 1 - Math.min(Math.abs(dragX) / 600, 0.4) } : undefined}
        {...swipe}
        onPointerLeave={swipe.onPointerUp}
      >
        {"일월화수목금토".split("").map((w, i) => (
          <div key={w} className={`cal-week ${i === 0 ? "sun" : i === 6 ? "sat" : ""}`}>{w}</div>
        ))}
        {monthGrid(month).map((d) => {
          const ymd = toYmd(d);
          const info = days[ymd];
          const out = d.getMonth() !== month.getMonth();
          const cele = celebrationsOn(couple, ymd);
          return (
            <button
              key={ymd}
              className={`cal-cell ${out ? "out" : ""} ${ymd === t ? "today" : ""} ${info?.thumbnail ? "has-thumb" : ""}`}
              onClick={() => setSelected(ymd)}
            >
              {info?.thumbnail && (
                <span className={`cal-thumbs n${Math.min((info.thumbnails?.length || 1), 4)}`}>
                  {(info.thumbnails?.length ? info.thumbnails : [info.thumbnail]).slice(0, 4).map((m, i) => (
                    <Thumb key={i} media={m} />
                  ))}
                </span>
              )}
              <span className="cal-num">{d.getDate()}</span>
              {cele.length ? (
                <span className={`cal-tag ${cele.every((c) => c.kind === "day") ? "soft" : ""}`}>
                  {cele.map((c) => c.label).join("·")}
                </span>
              ) : info?.events.length ? (
                <span className="cal-dot">💗</span>
              ) : null}
              {info && info.postCount > 1 && <span className="cal-badge">{info.postCount}</span>}
            </button>
          );
        })}
      </div>

      {selected && <DaySheet date={selected} celebrations={celebrationsOn(couple, selected)} onClose={() => setSelected(null)} onChanged={load} />}
    </div>
  );
}

function DaySheet({ date, celebrations, onClose, onChanged }: { date: string; celebrations: Celebration[]; onClose: () => void; onChanged: () => void }) {
  const navigate = useNavigate();
  const [events, setEvents] = useState<DateEvent[]>([]);
  const [posts, setPosts] = useState<PostGridItem[]>([]);
  const [editing, setEditing] = useState<DateEvent | "new" | null>(null);

  const load = useCallback(async () => {
    const [ev, ps] = await Promise.all([
      api.get<DateEvent[]>(`/events?month=${date.slice(0, 7)}`),
      api.get<{ items: PostGridItem[] }>(`/posts?date=${date}&limit=50&view=grid`),
    ]);
    setEvents(ev.filter((e) => e.date === date));
    setPosts(ps.items);
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const afterSave = () => {
    setEditing(null);
    load();
    onChanged();
  };

  const remove = async (e: DateEvent) => {
    if (!confirm(`'${e.title}' 일정을 삭제할까요?`)) return;
    await api.del(`/events/${e.id}`);
    afterSave();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3>{formatKo(date)}</h3>
        {celebrations.length > 0 && <p className="day-celebrations">{celebrations.map((c) => c.name).join(" · ")}</p>}

        {editing ? (
          <EventForm date={date} event={editing === "new" ? undefined : editing} onSaved={afterSave} onCancel={() => setEditing(null)} />
        ) : (
          <>
            <section>
              <div className="row between">
                <h4>데이트 일정</h4>
                <button className="link-btn" onClick={() => setEditing("new")}>+ 일정 추가</button>
              </div>
              {events.length === 0 && <p className="muted small">아직 일정이 없어요</p>}
              {events.map((e) => (
                <div key={e.id} className="event-item">
                  <div>
                    <strong>{e.title}</strong>
                    <div className="muted small">
                      {e.time}
                      {e.time && e.location && " · "}
                      <PlaceLink place={e} />
                    </div>
                    {e.memo && <p className="small">{e.memo}</p>}
                  </div>
                  <div className="event-actions">
                    <button className="link-btn" onClick={() => navigate(`/upload?date=${date}&eventId=${e.id}`)}>📷</button>
                    <button className="link-btn" onClick={() => setEditing(e)}>수정</button>
                    <button className="link-btn danger" onClick={() => remove(e)}>삭제</button>
                  </div>
                </div>
              ))}
            </section>

            <section>
              <div className="row between">
                <h4>추억 {posts.length > 0 && posts.length}</h4>
                <Link className="link-btn" to={`/upload?date=${date}`}>+ 사진·영상 올리기</Link>
              </div>
              {posts.length === 0 ? (
                <p className="muted small">이 날의 추억을 남겨보세요</p>
              ) : (
                <div className="grid3">
                  {posts.map((p) => (
                    <Link key={p.id} to={`/posts/${p.id}`} className="grid-item">
                      <Thumb media={p.media[0]} />
                      {(p.media[0]?.sourceType ?? p.media[0]?.type) === "video"
                        ? <span className="grid-multi">▶</span>
                        : (p.mediaCount ?? p.media.length) > 1 && <span className="grid-multi">⧉</span>}
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
