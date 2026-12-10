import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "../lib/api";
import { formatKo } from "../lib/date";
import { Thumb } from "../components/MediaView";

type MapPost = {
  id: string; date: string; location: string | null; address: string | null; lat: number; lng: number; placeId: string | null;
  thumb: { url: string; type: string } | null;
};
type MapEvent = { id: string; title: string; date: string; location: string | null; address: string | null; lat: number; lng: number };
type Spot = { key: string; name: string; address: string | null; lat: number; lng: number; posts: MapPost[]; events: MapEvent[] };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** 같은 장소(장소 ID 또는 거의 같은 좌표)끼리 묶기 */
function groupSpots(posts: MapPost[], events: MapEvent[]): Spot[] {
  const spots = new Map<string, Spot>();
  const keyOf = (x: { lat: number; lng: number; placeId?: string | null }) =>
    x.placeId ? `p:${x.placeId}` : `c:${x.lat.toFixed(4)},${x.lng.toFixed(4)}`;
  const spot = (x: { lat: number; lng: number; placeId?: string | null; location: string | null; address: string | null }) => {
    const k = keyOf(x);
    let s = spots.get(k);
    if (!s) spots.set(k, (s = { key: k, name: x.location ?? "이름 없는 장소", address: x.address, lat: x.lat, lng: x.lng, posts: [], events: [] }));
    return s;
  };
  posts.forEach((p) => spot(p).posts.push(p));
  events.forEach((e) => {
    // 같은 좌표에 추억이 있으면 그 장소에 붙임
    const near = [...spots.values()].find((s) => Math.abs(s.lat - e.lat) < 0.0005 && Math.abs(s.lng - e.lng) < 0.0005);
    (near ?? spot(e)).events.push(e);
  });
  return [...spots.values()];
}

function markerIcon(s: Spot) {
  const img = s.posts.find((p) => p.thumb?.type === "image")?.thumb?.url;
  const count = s.posts.length + s.events.length;
  const html = img
    ? `<div class="map-pin photo"><img src="${esc(img)}" alt="" loading="lazy" decoding="async" />${count > 1 ? `<span>${count}</span>` : ""}</div>`
    : `<div class="map-pin dot">${count > 1 ? `<span>${count}</span>` : ""}</div>`;
  return L.divIcon({ html, className: "", iconSize: img ? [46, 46] : [22, 22], iconAnchor: img ? [23, 46] : [11, 11] });
}

/** 데이트했던 곳 지도 */
export default function MapPage() {
  const box = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<{ posts: MapPost[]; events: MapEvent[] } | null>(null);
  const [selected, setSelected] = useState<Spot | null>(null);
  const spots = useMemo(() => (data ? groupSpots(data.posts, data.events) : []), [data]);

  useEffect(() => {
    api.get<{ posts: MapPost[]; events: MapEvent[] }>("/posts/map").then(setData).catch(() => setData({ posts: [], events: [] }));
  }, []);

  useEffect(() => {
    if (!box.current || !data) return;
    const map = L.map(box.current, { zoomControl: false, attributionControl: true });
    if (spots.length) {
      map.fitBounds(L.latLngBounds(spots.map((s) => [s.lat, s.lng])), { padding: [50, 50], maxZoom: 15, animate: false });
    } else {
      map.setView([37.5665, 126.978], 11);
    }
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);

    spots.forEach((s) => L.marker([s.lat, s.lng], { icon: markerIcon(s) }).on("click", () => setSelected(s)).addTo(map));
    map.on("click", () => setSelected(null));
    return () => void map.remove();
  }, [data, spots]);

  return (
    <div className="map-page">
      <div className="map-summary">
        {data ? (spots.length ? <>데이트한 곳 <strong>{spots.length}</strong>곳</> : "아직 장소가 있는 추억이 없어요") : "지도 불러오는 중…"}
      </div>
      <div ref={box} className="map-box" />
      {data && !spots.length && (
        <p className="map-empty muted">추억이나 일정을 올릴 때 장소를 넣으면 지도에 표시돼요</p>
      )}
      {selected && (
        <div className="map-card">
          <div className="map-card-head">
            <div>
              <strong>{selected.name}</strong>
              {selected.address && <span className="muted small">{selected.address}</span>}
            </div>
            <button className="icon-btn" onClick={() => setSelected(null)} aria-label="닫기">✕</button>
          </div>
          {selected.posts.length > 0 && (
            <div className="map-card-posts">
              {selected.posts.map((p) => (
                <Link key={p.id} to={`/posts/${p.id}`} className="map-card-post">
                  <Thumb media={p.thumb} />
                  <span>{p.date.slice(2).replace(/-/g, ".")}</span>
                </Link>
              ))}
            </div>
          )}
          {selected.events.map((e) => (
            <p key={e.id} className="small map-card-event">📅 {e.title} · {formatKo(e.date)}</p>
          ))}
        </div>
      )}
    </div>
  );
}
