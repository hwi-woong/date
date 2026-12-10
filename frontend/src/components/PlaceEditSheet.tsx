import { useState } from "react";
import { api, type PlaceFields, type Post } from "../lib/api";
import { emptyPlace } from "../lib/place";
import PlacePicker from "./PlacePicker";

/** 이미 올린 게시물의 장소 고치기 (두 사람 모두 가능) */
export default function PlaceEditSheet({ post, onSaved, onClose }: { post: Post; onSaved: (p: Post) => void; onClose: () => void }) {
  const [place, setPlace] = useState<PlaceFields>({
    location: post.location, address: post.address, lat: post.lat, lng: post.lng, placeId: post.placeId,
  });
  const [busy, setBusy] = useState(false);

  const save = async (next: PlaceFields) => {
    setBusy(true);
    try {
      onSaved(await api.patch<Post>(`/posts/${post.id}`, next));
      onClose();
    } catch (e) {
      alert(e instanceof Error ? e.message : "저장하지 못했어요");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet place-edit-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3 className="sheet-title">장소 {post.location ? "수정" : "추가"}</h3>
        <PlacePicker value={place} onChange={setPlace} />
        <p className="muted small">검색 결과에서 고르면 지도에도 표시돼요</p>
        <div className="sheet-actions">
          {post.location && (
            <button className="btn" disabled={busy} onClick={() => confirm("장소를 지울까요?") && save(emptyPlace)}>
              장소 지우기
            </button>
          )}
          <button className="btn primary" disabled={busy || !place.location?.trim()} onClick={() => save(place)}>
            {busy ? "저장 중…" : "저장"}
          </button>
        </div>
      </div>
    </div>
  );
}
