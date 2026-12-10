import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, type PostGridItem } from "../lib/api";
import { type Suggest } from "../lib/tags";
import { Thumb } from "../components/MediaView";
import { PinIcon, SearchIcon } from "../components/Icons";

/** 해시태그·갔던 장소로 추억 찾기 */
export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [text, setText] = useState(q);
  const [suggest, setSuggest] = useState<Suggest | null>(null);
  const [results, setResults] = useState<PostGridItem[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get<Suggest>("/posts/suggest").then(setSuggest).catch(() => {});
  }, []);

  useEffect(() => {
    setText(q);
    if (!q.trim()) return setResults(null);
    setLoading(true);
    api
      .get<{ items: PostGridItem[] }>(`/posts/search?q=${encodeURIComponent(q.trim())}&view=grid`)
      .then((r) => setResults(r.items))
      .catch(() => setResults([]))
      .finally(() => setLoading(false));
  }, [q]);

  const go = (v: string) => setParams(v.trim() ? { q: v.trim() } : {});
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // 한글 조합이 끝난 값을 쓰도록 입력창 값을 직접 읽음
    const input = (e.currentTarget as HTMLFormElement).elements.namedItem("q") as HTMLInputElement;
    (document.activeElement as HTMLElement | null)?.blur();
    go(input.value);
  };

  return (
    <div className="page search-page">
      <form className="search-bar" onSubmit={submit}>
        <SearchIcon size={18} />
        <input
          name="q"
          type="search"
          placeholder="#해시태그나 장소·지역 검색"
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="search"
          autoComplete="off"
        />
        {text && (
          <button type="button" className="link-btn muted small" onClick={() => go("")}>지우기</button>
        )}
      </form>

      {!q && suggest && (
        <>
          {suggest.tags.length > 0 && (
            <section className="search-section">
              <h3>해시태그</h3>
              <div className="tag-suggest">
                {suggest.tags.map((t) => (
                  <button key={t.tag} className="tag-chip" onClick={() => go(`#${t.tag}`)}>
                    #{t.tag} <span className="count">{t.count}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {suggest.places.length > 0 && (
            <section className="search-section">
              <h3>갔던 곳</h3>
              <div className="place-list">
                {suggest.places.map((p) => (
                  <button key={p.place} className="place-row" onClick={() => go(p.place)}>
                    <PinIcon size={18} />
                    <span>{p.place}</span>
                    <span className="count">{p.count}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {!suggest.tags.length && !suggest.places.length && (
            <p className="muted center">추억을 올릴 때 해시태그나 장소를 넣으면 여기서 찾을 수 있어요</p>
          )}
        </>
      )}

      {q && (
        <section className="search-section">
          <h3>
            ‘{q}’ {loading ? "찾는 중…" : results ? `추억 ${results.length}개` : ""}
          </h3>
          {results && results.length === 0 && !loading && <p className="muted center">찾는 추억이 없어요</p>}
          <div className="search-grid">
            {results?.map((p) => {
              const count = p.mediaCount ?? p.media.length;
              return (
                <Link key={p.id} to={`/posts/${p.id}`} className="search-item">
                  <Thumb media={p.media[0]} />
                  {count > 1 && <span className="multi">{count}</span>}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
