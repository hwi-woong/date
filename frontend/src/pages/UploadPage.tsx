import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, type DateEvent, type PlaceFields, type Post } from "../lib/api";
import { uploadMedia } from "../lib/upload";
import { emptyPlace } from "../lib/place";
import PlacePicker from "../components/PlacePicker";
import TagInput from "../components/TagInput";
import { today } from "../lib/date";

type Preview = { file: File; url: string; video: boolean };

export default function UploadPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [files, setFiles] = useState<Preview[]>([]);
  const previewUrls = useRef(new Set<string>());
  const [date, setDate] = useState(params.get("date") ?? today());
  const [eventId, setEventId] = useState(params.get("eventId") ?? "");
  const [caption, setCaption] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [place, setPlace] = useState<PlaceFields>(emptyPlace);
  const [events, setEvents] = useState<DateEvent[]>([]);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);

  // 선택한 날짜의 일정 목록 (연결용)
  useEffect(() => {
    api.get<DateEvent[]>(`/events?month=${date.slice(0, 7)}`).then((ev) => {
      const sameDay = ev.filter((e) => e.date === date);
      setEvents(sameDay);
      if (eventId && !sameDay.some((e) => e.id === eventId)) setEventId("");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    const urls = previewUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const pick = (list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list).slice(0, 10 - files.length).map((file) => {
      const url = URL.createObjectURL(file);
      previewUrls.current.add(url);
      return { file, url, video: file.type.startsWith("video/") };
    });
    setFiles((prev) => [...prev, ...next]);
  };

  const remove = (url: string) => {
    URL.revokeObjectURL(url);
    previewUrls.current.delete(url);
    setFiles((prev) => prev.filter((file) => file.url !== url));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (files.length === 0) return setError("사진이나 동영상을 선택해주세요");
    setError("");
    setProgress(0);
    try {
      // 1) 저장소에 직접 업로드 → 2) 게시물 생성
      const media = await uploadMedia(files.map((f) => f.file), setProgress, true);
      const post = await api.post<Post>("/posts", {
        date,
        caption: caption || undefined,
        tags,
        eventId: eventId || undefined,
        ...place,
        media,
      });
      navigate(`/posts/${post.id}`, { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setProgress(null);
    }
  };

  return (
    <form className="page form upload" onSubmit={submit}>
      <h2 className="page-title">추억 올리기</h2>

      <div className="upload-grid">
        {files.map((f) => (
          <div className="upload-item" key={f.url}>
            {f.video ? <video src={f.url} muted /> : <img src={f.url} alt="" />}
            <button type="button" className="remove" onClick={() => remove(f.url)}>✕</button>
          </div>
        ))}
        {files.length < 10 && (
          <label className="upload-add">
            <input type="file" accept="image/*,video/*" multiple hidden onChange={(e) => pick(e.target.files)} />
            <span>＋</span>
            <small>사진·동영상</small>
          </label>
        )}
      </div>

      <label className="field">
        <span>날짜</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </label>
      {events.length > 0 && (
        <label className="field">
          <span>데이트 일정 연결</span>
          <select
            value={eventId}
            onChange={(e) => {
              setEventId(e.target.value);
              const ev = events.find((x) => x.id === e.target.value);
              if (ev?.location && !place.location)
                setPlace({ location: ev.location, address: ev.address, lat: ev.lat, lng: ev.lng, placeId: ev.placeId });
            }}
          >
            <option value="">연결 안 함</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        </label>
      )}
      <textarea placeholder="오늘의 이야기를 남겨주세요…" rows={4} value={caption} onChange={(e) => setCaption(e.target.value)} />
      <div className="field">
        <span>해시태그 (선택)</span>
        <TagInput value={tags} onChange={setTags} />
      </div>
      <PlacePicker value={place} onChange={setPlace} />

      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={progress !== null}>
        {progress === 0 ? "미디어 준비 중…" : progress === null ? "공유하기" : `올리는 중… ${progress}%`}
      </button>
    </form>
  );
}
