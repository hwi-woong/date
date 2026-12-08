import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, getAccessToken, type DateEvent, type PlaceFields, type Post } from "../lib/api";
import { emptyPlace } from "../lib/place";
import PlacePicker from "../components/PlacePicker";
import { today } from "../lib/date";

type Preview = { file: File; url: string; video: boolean };

export default function UploadPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [files, setFiles] = useState<Preview[]>([]);
  const [date, setDate] = useState(params.get("date") ?? today());
  const [eventId, setEventId] = useState(params.get("eventId") ?? "");
  const [caption, setCaption] = useState("");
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

  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), [files]);

  const pick = (list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list).map((file) => ({ file, url: URL.createObjectURL(file), video: file.type.startsWith("video/") }));
    setFiles((prev) => [...prev, ...next].slice(0, 10));
  };

  const removeAt = (i: number) => setFiles((prev) => prev.filter((_, idx) => idx !== i));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (files.length === 0) return setError("사진이나 동영상을 선택해주세요");
    setError("");
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f.file));
    fd.append("date", date);
    if (caption) fd.append("caption", caption);
    for (const [k, v] of Object.entries(place)) if (v != null && v !== "") fd.append(k, String(v));
    if (eventId) fd.append("eventId", eventId);

    // 업로드 진행률 표시를 위해 XHR 사용 (토큰은 미리 갱신)
    setProgress(0);
    const token = await getAccessToken();
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/posts");
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      const data = JSON.parse(xhr.responseText || "{}");
      if (xhr.status >= 400) return setError(data.message ?? "업로드에 실패했습니다");
      navigate(`/posts/${(data as Post).id}`, { replace: true });
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("네트워크 오류가 발생했습니다");
    };
    xhr.send(fd);
  };

  return (
    <form className="page form upload" onSubmit={submit}>
      <h2 className="page-title">추억 올리기</h2>

      <div className="upload-grid">
        {files.map((f, i) => (
          <div className="upload-item" key={f.url}>
            {f.video ? <video src={f.url} muted /> : <img src={f.url} alt="" />}
            <button type="button" className="remove" onClick={() => removeAt(i)}>✕</button>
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
      <PlacePicker value={place} onChange={setPlace} />

      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={progress !== null}>
        {progress !== null ? `올리는 중… ${progress}%` : "공유하기"}
      </button>
    </form>
  );
}
