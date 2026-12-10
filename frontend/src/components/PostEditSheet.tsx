import { useState } from "react";
import { api, type PlaceFields, type Post } from "../lib/api";
import { emptyPlace } from "../lib/place";
import { captionTags } from "../lib/tags";
import PlacePicker from "./PlacePicker";
import TagInput from "./TagInput";

/**
 * 이미 올린 게시물 고치기.
 * 작성자: 글·해시태그·장소 / 연인: 장소만
 */
export default function PostEditSheet({
  post, canEditText, onSaved, onClose,
}: { post: Post; canEditText: boolean; onSaved: (p: Post) => void; onClose: () => void }) {
  const [caption, setCaption] = useState(post.caption ?? "");
  // 글 속 #태그는 글에 남아 있으니 칩에는 따로 붙인 태그만
  const [tags, setTags] = useState<string[]>(() => {
    const inCaption = new Set(captionTags(post.caption));
    return post.tags.filter((t) => !inCaption.has(t));
  });
  const [place, setPlace] = useState<PlaceFields>({
    location: post.location, address: post.address, lat: post.lat, lng: post.lng, placeId: post.placeId,
  });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const placeBody = place.location?.trim() ? place : emptyPlace;
      const body = canEditText ? { caption: caption.trim() || null, tags, ...placeBody } : placeBody;
      onSaved(await api.patch<Post>(`/posts/${post.id}`, body));
      onClose();
    } catch (e) {
      alert(e instanceof Error ? e.message : "저장하지 못했어요");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet post-edit-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3 className="sheet-title">{canEditText ? "게시물 수정" : `장소 ${post.location ? "수정" : "추가"}`}</h3>
        {canEditText && (
          <>
            <textarea
              placeholder="오늘의 이야기를 남겨주세요…"
              rows={4}
              maxLength={2200}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
            />
            <div className="field">
              <span>해시태그</span>
              <TagInput value={tags} onChange={setTags} />
            </div>
          </>
        )}
        <div className="field">
          <span>장소</span>
          <PlacePicker value={place} onChange={setPlace} />
          <span className="muted small">검색 결과에서 고르면 지도에도 표시돼요. 비우고 저장하면 장소가 지워져요</span>
        </div>
        {!canEditText && <p className="muted small">글과 해시태그는 올린 사람만 고칠 수 있어요</p>}
        <div className="sheet-actions">
          <button className="btn" disabled={busy} onClick={onClose}>취소</button>
          <button className="btn primary" disabled={busy} onClick={save}>{busy ? "저장 중…" : "저장"}</button>
        </div>
      </div>
    </div>
  );
}
