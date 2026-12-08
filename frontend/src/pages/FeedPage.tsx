import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Post } from "../lib/api";
import PostCard from "../components/PostCard";

export default function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const loading = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loading.current || done) return;
    loading.current = true;
    const r = await api.get<{ items: Post[]; nextCursor: string | null }>(`/posts${cursor ? `?cursor=${cursor}` : ""}`);
    setPosts((prev) => [...prev, ...r.items]);
    setCursor(r.nextCursor);
    setDone(!r.nextCursor);
    loading.current = false;
  }, [cursor, done]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore());
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  return (
    <div className="page feed">
      <h2 className="page-title">우리의 추억</h2>
      {done && posts.length === 0 && (
        <div className="empty-state">
          <p>아직 올린 추억이 없어요</p>
          <Link className="btn primary" to="/upload">첫 추억 올리기</Link>
        </div>
      )}
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      <div ref={sentinel} style={{ height: 1 }} />
    </div>
  );
}
