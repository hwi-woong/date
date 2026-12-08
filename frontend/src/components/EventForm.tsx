import { useState, type FormEvent } from "react";
import { api, type DateEvent, type PlaceFields } from "../lib/api";
import PlacePicker from "./PlacePicker";

export default function EventForm({
  date, event, onSaved, onCancel,
}: { date: string; event?: DateEvent; onSaved: () => void; onCancel: () => void }) {
  const [form, setForm] = useState({
    title: event?.title ?? "",
    date: event?.date ?? date,
    time: event?.time ?? "",
    memo: event?.memo ?? "",
  });
  const [place, setPlace] = useState<PlaceFields>({
    location: event?.location ?? null, address: event?.address ?? null,
    lat: event?.lat ?? null, lng: event?.lng ?? null, placeId: event?.placeId ?? null,
  });
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { ...form, ...place, time: form.time || null, memo: form.memo || null };
    try {
      if (event) await api.patch(`/events/${event.id}`, body);
      else await api.post("/events", body);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <input placeholder="어떤 데이트인가요? (예: 한강 피크닉)" value={form.title} onChange={set("title")} required />
      <div className="row">
        <input type="date" value={form.date} onChange={set("date")} required />
        <input type="time" value={form.time} onChange={set("time")} />
      </div>
      <PlacePicker value={place} onChange={setPlace} />
      <textarea placeholder="메모" rows={3} value={form.memo} onChange={set("memo")} />
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn" onClick={onCancel}>취소</button>
        <button className="btn primary">{event ? "수정" : "추가"}</button>
      </div>
    </form>
  );
}
