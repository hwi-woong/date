import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, type Couple, type Post, type User } from "../lib/api";
import { useAuth } from "../lib/auth";
import { dDay } from "../lib/date";
import Avatar from "../components/Avatar";
import { HeartOutline } from "../components/Icons";
import { Thumb } from "../components/MediaView";

export default function ProfilePage() {
  const { user: me, logout } = useAuth();
  const [couple, setCouple] = useState<Couple | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.get<Couple>("/couple").then(setCouple);
    api.get<{ items: Post[] }>("/posts?limit=50").then((r) => setPosts(r.items));
  }, []);

  const updateStart = async (startDate: string) => {
    setCouple(await api.patch<Couple>("/couple", { startDate: startDate || null }));
  };

  const copy = async () => {
    if (!couple) return;
    await navigator.clipboard.writeText(couple.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!couple) return <p className="page muted">불러오는 중…</p>;
  const [a, b] = couple.members;

  return (
    <div className="page">
      <section className="couple-head">
        <div className="couple-avatars">
          {a && <MemberAvatar m={a} mine={a.id === me?.id} />}
          <span className="heart"><HeartOutline size={22} /></span>
          {b ? <MemberAvatar m={b} mine={b.id === me?.id} /> : <span className="avatar placeholder" style={{ width: 64, height: 64 }}>?</span>}
        </div>
        <h2>
          {a?.nickname} {b ? `& ${b.nickname}` : ""}
        </h2>
        <div className="insta-links">
          {couple.members.filter((m) => m.handle).map((m) => (
            <a key={m.id} href={`https://www.instagram.com/${m.handle}/`} target="_blank" rel="noreferrer" className="insta-link">
              <InstaGlyph /> @{m.handle}
            </a>
          ))}
        </div>
        {couple.startDate ? (
          <p className="dday">D+{dDay(couple.startDate)}</p>
        ) : (
          <p className="muted small">사귄 날을 설정하면 D-day가 표시돼요</p>
        )}
        <label className="field inline">
          <span>사귄 날</span>
          <input type="date" value={couple.startDate ?? ""} onChange={(e) => updateStart(e.target.value)} />
        </label>
        <div className="stats">
          <div><strong>{posts.length}</strong><span>추억</span></div>
          <div><strong>{posts.reduce((n, p) => n + p.media.length, 0)}</strong><span>사진·영상</span></div>
        </div>
      </section>

      {!b && (
        <section className="card invite">
          <p>연인에게 초대 코드를 보내주세요</p>
          <button className="code" onClick={copy}>{couple.inviteCode}</button>
          <span className="muted small">{copied ? "복사됨!" : "탭해서 복사"}</span>
        </section>
      )}

      <div className="grid3">
        {posts.map((p) => (
          <Link key={p.id} to={`/posts/${p.id}`} className="grid-item">
            <Thumb media={p.media[0]} />
            {p.media.length > 1 && <span className="grid-multi">⧉</span>}
          </Link>
        ))}
      </div>

      <button className="link-btn muted logout" onClick={logout}>로그아웃</button>
    </div>
  );
}

/** 내 사진은 눌러서 프로필 편집 (연필 표시) */
function MemberAvatar({ m, mine }: { m: User; mine: boolean }) {
  const navigate = useNavigate();
  if (!mine) return <Avatar user={m} size={64} />;
  return (
    <button type="button" className="my-avatar" onClick={() => navigate("/me/edit")} aria-label="내 프로필 편집">
      <Avatar user={m} size={64} />
      <span className="edit-dot" aria-hidden>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
        </svg>
      </span>
    </button>
  );
}

function InstaGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
