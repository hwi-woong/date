import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useRealtime } from "../lib/realtime";
import { formatKo, timeAgo } from "../lib/date";
import Avatar from "../components/Avatar";
import { Thumb } from "../components/MediaView";

type Item = {
  type: "like" | "comment" | "post" | "event";
  id: string;
  actor: { id: string; nickname: string; avatarUrl: string | null };
  createdAt: string;
  isNew: boolean;
  text?: string;
  post?: { id: string; thumb: { url: string; type: string } | null };
  event?: { id: string; title: string; date: string };
};

function describe(i: Item) {
  switch (i.type) {
    case "like": return "님이 회원님의 추억을 좋아합니다.";
    case "comment": return `님이 댓글을 남겼어요: ${i.text}`;
    case "post": return "님이 새 추억을 올렸어요.";
    case "event": return `님이 ${formatKo(i.event!.date)}에 '${i.event!.title}' 일정을 추가했어요.`;
  }
}

export default function ActivityPage() {
  const { subscribe, setActivityUnread } = useRealtime();
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    const load = () =>
      api.get<{ items: Item[] }>("/activity").then((r) => {
        setItems(r.items);
        api.post("/activity/seen").catch(() => {});
        setActivityUnread(0);
      });
    load();
    // 보고 있는 동안 새 알림이 오면 바로 반영
    return subscribe((e) => (e.type === "activity" || e.type === "reconnect") && load());
  }, [subscribe, setActivityUnread]);

  if (!items) return <p className="page muted">불러오는 중…</p>;
  const fresh = items.filter((i) => i.isNew);
  const old = items.filter((i) => !i.isNew);

  return (
    <div className="page activity">
      <h2 className="page-title">알림</h2>
      {items.length === 0 && (
        <div className="empty-state">
          <p>아직 알림이 없어요</p>
          <p className="small">연인이 좋아요·댓글을 남기거나 새 추억·일정을 올리면 여기에 보여요</p>
        </div>
      )}
      {fresh.length > 0 && <Section title="새 알림" items={fresh} />}
      {old.length > 0 && <Section title="이전 알림" items={old} />}
    </div>
  );
}

function Section({ title, items }: { title: string; items: Item[] }) {
  return (
    <section className="activity-section">
      <h4>{title}</h4>
      {items.map((i) => {
        const to = i.post ? `/posts/${i.post.id}` : "/";
        return (
          <Link key={i.id} to={to} className={`activity-item ${i.isNew ? "new" : ""}`}>
            <Avatar user={i.actor} size={40} />
            <p className="activity-text">
              <strong>{i.actor.nickname}</strong>
              {describe(i)} <span className="muted small">{timeAgo(i.createdAt)}</span>
            </p>
            {i.post?.thumb && <span className="activity-thumb"><Thumb media={i.post.thumb} /></span>}
            {i.type === "event" && <span className="activity-thumb event">📅</span>}
          </Link>
        );
      })}
    </section>
  );
}
