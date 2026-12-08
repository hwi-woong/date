import { useEffect, useRef, useState } from "react";
import { api, ApiError, type PlaceFields, type PlaceResult } from "../lib/api";
import { currentPosition, emptyPlace, formatDistance, fromResult } from "../lib/place";

/**
 * 장소 입력: 장소명 검색(카카오 로컬) 또는 현재 위치 주변 장소에서 선택.
 * 검색 결과를 고르지 않고 직접 입력해도 이름만 저장된다.
 */
export default function PlacePicker({ value, onChange }: { value: PlaceFields; onChange: (p: PlaceFields) => void }) {
  const [query, setQuery] = useState(value.location ?? "");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const pos = useRef<{ lat: number; lng: number } | null>(null); // 거리순 검색용
  const skipSearch = useRef(true);

  // 입력 후 300ms 뒤 검색
  useEffect(() => {
    if (skipSearch.current) {
      skipSearch.current = false;
      return;
    }
    const q = query.trim();
    if (!q) return setResults([]);
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ query: q });
        if (pos.current) params.set("lat", String(pos.current.lat)), params.set("lng", String(pos.current.lng));
        setResults(await api.get<PlaceResult[]>(`/places/search?${params}`));
        setNotice("");
        setOpen(true);
      } catch (e) {
        setResults([]);
        setNotice(e instanceof ApiError && e.status === 503 ? e.message : "");
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const type = (text: string) => {
    setQuery(text);
    // 직접 입력 중에는 이름만 (좌표 정보는 해제)
    onChange({ ...emptyPlace, location: text || null });
  };

  const pick = (r: PlaceResult) => {
    skipSearch.current = true;
    setQuery(r.name);
    onChange(fromResult(r));
    setOpen(false);
  };

  const clear = () => {
    skipSearch.current = true;
    setQuery("");
    setResults([]);
    onChange(emptyPlace);
  };

  const useCurrentLocation = async () => {
    setBusy(true);
    setNotice("");
    try {
      const here = await currentPosition();
      pos.current = here;
      const r = await api.get<{ current: PlaceResult; places: PlaceResult[] }>(
        `/places/nearby?lat=${here.lat}&lng=${here.lng}`,
      );
      setResults([r.current, ...r.places]);
      setOpen(true);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const picked = Boolean(value.address || value.lat != null);

  return (
    <div className="place-picker">
      <div className="place-input">
        <span aria-hidden>📍</span>
        <input
          placeholder="장소 검색 (예: 여의도 한강공원)"
          value={query}
          onChange={(e) => type(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
        />
        {query && (
          <button type="button" className="link-btn muted" onClick={clear} aria-label="장소 지우기">
            ✕
          </button>
        )}
        <button type="button" className="here-btn" onClick={useCurrentLocation} disabled={busy}>
          {busy ? "찾는 중…" : "현재 위치"}
        </button>
      </div>

      {picked && value.address && <p className="place-picked small muted">{value.address}</p>}
      {notice && <p className="small muted">{notice}</p>}

      {open && results.length > 0 && (
        <ul className="place-results">
          {results.map((r, i) => (
            <li key={r.placeId ?? `here-${i}`}>
              <button type="button" onClick={() => pick(r)}>
                <span className="place-name">
                  {r.placeId ? r.name : `📍 ${r.name}`}
                  {r.category && <span className="muted small"> {r.category}</span>}
                </span>
                <span className="muted small">
                  {[r.address, formatDistance(r.distance) || null].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="muted small" onClick={() => setOpen(false)}>
              닫기
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}
