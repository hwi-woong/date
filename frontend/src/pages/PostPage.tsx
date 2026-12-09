import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, type Comment, type Post } from "../lib/api";
import { useChatInput } from "../lib/useChatInput";
import { useAuth } from "../lib/auth";
import { timeAgo } from "../lib/date";
import PostCard from "../components/PostCard";
import Avatar from "../components/Avatar";

export default function PostPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.get<Post>(`/posts/${id}`), api.get<Comment[]>(`/posts/${id}/comments`)])
      .then(([p, c]) => {
        setPost(p);
        setComments(c);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const { text, setText, submit: addComment, inputProps } = useChatInput(async (content) => {
    try {
      const c = await api.post<Comment>(`/posts/${id}/comments`, { content });
      setComments((prev) => [...prev, c]);
    } catch {
      setText(content);
    }
  });

  const delComment = async (c: Comment) => {
    await api.del(`/posts/${id}/comments/${c.id}`);
    setComments((prev) => prev.filter((x) => x.id !== c.id));
  };

  const delPost = async () => {
    if (!confirm("이 추억을 삭제할까요? 사진과 영상도 함께 삭제돼요.")) return;
    await api.del(`/posts/${id}`);
    navigate("/feed", { replace: true });
  };

  if (error) return <p className="page error">{error}</p>;
  if (!post) return <p className="page muted">불러오는 중…</p>;

  return (
    <div className="page">
      <div className="row between">
        <button className="link-btn" onClick={() => navigate(-1)}>‹ 뒤로</button>
        {post.author.id === user?.id && <button className="link-btn danger" onClick={delPost}>삭제</button>}
      </div>
      <PostCard key={post.id} post={post} />

      <section className="comments">
        {comments.map((c) => (
          <div className="comment" key={c.id}>
            <Avatar user={c.author} size={28} />
            <div className="grow">
              <strong>{c.author.nickname}</strong> {c.content}
              <div className="muted small">{timeAgo(c.createdAt)}</div>
            </div>
            {c.author.id === user?.id && (
              <button className="link-btn danger small" onClick={() => delComment(c)}>삭제</button>
            )}
          </div>
        ))}
        <form className="comment-form" onSubmit={addComment}>
          <input placeholder="댓글 달기…" {...inputProps} maxLength={1000} enterKeyHint="send" />
          <button className="link-btn" disabled={!text.trim()}>게시</button>
        </form>
      </section>
    </div>
  );
}
