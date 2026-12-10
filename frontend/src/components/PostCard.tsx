import { Link } from "react-router-dom";
import { useState } from "react";
import { api, type Post } from "../lib/api";
import { formatKo, timeAgo } from "../lib/date";
import MediaCarousel from "./MediaView";
import Avatar from "./Avatar";
import PlaceLink from "./PlaceLink";
import PostEditSheet from "./PostEditSheet";
import { useAuth } from "../lib/auth";
import { CommentIcon, HeartOutline, PaperPlane, PinIcon, ShareIcon } from "./Icons";

export default function PostCard({ post, onChange }: { post: Post; onChange?: (p: Post) => void }) {
  const [p, setP] = useState(post);
  const [editing, setEditing] = useState(false);
  const { user: me } = useAuth();
  const mine = me?.id === p.author.id;

  const toggleLike = async () => {
    const optimistic = { ...p, likedByMe: !p.likedByMe, likeCount: p.likeCount + (p.likedByMe ? -1 : 1) };
    setP(optimistic);
    const r = await api.post<{ likedByMe: boolean; likeCount: number }>(`/posts/${p.id}/like`);
    const next = { ...optimistic, ...r };
    setP(next);
    onChange?.(next);
  };

  const [sentToDm, setSentToDm] = useState(false);
  const sendToDm = async () => {
    await api.post("/messages", { postId: p.id });
    setSentToDm(true);
    setTimeout(() => setSentToDm(false), 2000);
  };

  /** 휴대폰 공유 시트로 사진·영상 보내기 (인스타그램 스토리/피드 등) */
  const share = async () => {
    try {
      const files = await Promise.all(
        p.media.map(async (m) => {
          const blob = await fetch(m.url).then((r) => r.blob());
          return new File([blob], m.url.split("/").pop() ?? "hilog", { type: blob.type });
        }),
      );
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files, text: p.caption ?? "" });
      } else {
        alert("이 브라우저에서는 사진 공유를 지원하지 않아요. 휴대폰에서 열어 공유해주세요.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") alert("공유하지 못했어요");
    }
  };

  return (
    <article className="post-card">
      <header className="post-head">
        <Avatar user={p.author} />
        <div className="post-head-text">
          <strong>{p.author.nickname}</strong>
          <span className="muted">
            {formatKo(p.date)}
            {p.location && <> · <PlaceLink place={p} /></>}
          </span>
        </div>
        <button
          className={`place-edit-btn ${mine || p.location ? "" : "empty"}`}
          onClick={() => setEditing(true)}
          aria-label={mine ? "게시물 수정" : p.location ? "장소 수정" : "장소 추가"}
        >
          {mine ? "수정" : <><PinIcon size={16} />{p.location ? "수정" : "장소 추가"}</>}
        </button>
      </header>
      {editing && (
        <PostEditSheet
          post={p}
          canEditText={mine}
          onClose={() => setEditing(false)}
          onSaved={(next) => {
            setP(next);
            onChange?.(next);
          }}
        />
      )}
      <MediaCarousel media={p.media} />
      <div className="post-actions">
        <button className={`icon-btn ${p.likedByMe ? "liked" : ""}`} onClick={toggleLike} aria-label="좋아요">
          <HeartOutline size={24} />
        </button>
        <Link to={`/posts/${p.id}`} className="icon-btn" aria-label="댓글">
          <CommentIcon size={23} />
        </Link>
        <button className="icon-btn plane" onClick={sendToDm} aria-label="연인에게 DM으로 보내기">
          <PaperPlane size={22} />
        </button>
        {sentToDm && <span className="small muted">DM으로 보냈어요</span>}
        <button className="icon-btn" onClick={share} aria-label="인스타그램 등으로 공유">
          <ShareIcon size={23} />
        </button>
        {p.event && <span className="chip">📅 {p.event.title}</span>}
      </div>
      <div className="post-body">
        {p.likeCount > 0 && <strong>좋아요 {p.likeCount}개</strong>}
        {p.caption && (
          <p>
            <strong>{p.author.nickname}</strong> <Caption text={p.caption} />
          </p>
        )}
        {extraTags(p).length > 0 && (
          <p className="post-tags">
            {extraTags(p).map((t) => (
              <Link key={t} to={`/search?q=${encodeURIComponent(`#${t}`)}`}>#{t}</Link>
            ))}
          </p>
        )}
        {p.commentCount > 0 && (
          <Link to={`/posts/${p.id}`} className="muted">
            댓글 {p.commentCount}개 모두 보기
          </Link>
        )}
        <span className="muted small">{timeAgo(p.createdAt)}</span>
      </div>
    </article>
  );
}

/** 글 속 #태그는 누르면 검색으로 */
function Caption({ text }: { text: string }) {
  const parts = text.split(/(#[\p{L}\p{N}_]+)/u);
  return (
    <>
      {parts.map((s, i) =>
        s.startsWith("#") && s.length > 1 ? (
          <Link key={i} className="tag-link" to={`/search?q=${encodeURIComponent(s)}`}>{s}</Link>
        ) : (
          s
        ),
      )}
    </>
  );
}

/** 글에 이미 쓴 태그는 빼고 따로 표시 */
const extraTags = (p: Post) => (p.tags ?? []).filter((t) => !(p.caption ?? "").toLowerCase().includes(`#${t}`));
