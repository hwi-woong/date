import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { formatKo } from "../lib/date";
import { loadKakaoMaps, type KakaoMaps } from "../lib/kakaoMap";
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

/** 지도 핀 HTML (사진이 있으면 사진 핀, 없으면 점) */
function pinOf(s: Spot) {
  const img = s.posts.find((p) => p.thumb?.type === "image")?.thumb?.url;
  const count = s.posts.length + s.events.length;
  const badge = count > 1 ? `<span>${count}</span>` : "";
  const html = img
    ? `<div class="map-pin photo"><img src="${esc(img)}" alt="" loading="lazy" decoding="async" />${badge}</div>`
    : `<div class="map-pin dot">${badge}</div>`;
  return { html, photo: Boolean(img) };
}

type OnSelect = (s: Spot | null) => void;
const SEOUL = { lat: 37.5665, lng: 126.978 };

/** 카카오맵 그리기. 정리 함수를 돌려준다 */
function drawKakao(maps: KakaoMaps, box: HTMLElement, spots: Spot[], onSelect: OnSelect) {
  const map = new maps.Map(box, { center: new maps.LatLng(SEOUL.lat, SEOUL.lng), level: 8 });
  const bounds = new maps.LatLngBounds();
  spots.forEach((s) => {
    const { html, photo } = pinOf(s);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "map-pin-btn";
    el.setAttribute("aria-label", s.name);
    el.innerHTML = html;
    el.addEventListener("click", () => onSelect(s));
    const position = new maps.LatLng(s.lat, s.lng);
    bounds.extend(position);
    // clickable: 핀을 누를 때 지도 클릭(선택 해제)이 함께 일어나지 않게 함
    new maps.CustomOverlay({ map, position, content: el, xAnchor: 0.5, yAnchor: photo ? 1 : 0.5, clickable: true });
  });
  if (spots.length) {
    map.setBounds(bounds, 50, 50, 50, 50);
    if (map.getLevel() < 4) map.setLevel(4); // 한 곳뿐일 때 너무 확대되지 않게
  }
  map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);
  maps.event.addListener(map, "click", () => onSelect(null));
  // 화면 회전 등으로 크기가 바뀌면 지도를 다시 맞춤
  const resize = new ResizeObserver(() => map.relayout());
  resize.observe(box);
  return () => {
    resize.disconnect();
    box.replaceChildren();
  };
}

/** 카카오맵을 쓸 수 없을 때(키 없음·장애) 대신 보여주는 OpenStreetMap */
async function drawOsm(box: HTMLElement, spots: Spot[], onSelect: OnSelect, cancelled: () => boolean) {
  const [{ default: L }] = await Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")]);
  if (cancelled()) return () => {};
  const map = L.map(box, { zoomControl: false, attributionControl: true });
  if (spots.length) {
    map.fitBounds(L.latLngBounds(spots.map((s) => [s.lat, s.lng])), { padding: [50, 50], maxZoom: 15, animate: false });
  } else {
    map.setView([SEOUL.lat, SEOUL.lng], 11);
  }
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  L.control.zoom({ position: "bottomright" }).addTo(map);
  spots.forEach((s) => {
    const { html, photo } = pinOf(s);
    const icon = L.divIcon({ html, className: "", iconSize: photo ? [46, 46] : [22, 22], iconAnchor: photo ? [23, 46] : [11, 11] });
    L.marker([s.lat, s.lng], { icon }).on("click", () => onSelect(s)).addTo(map);
  });
  map.on("click", () => onSelect(null));
  return () => void map.remove();
}

/** 데이트했던 곳 지도 */
export default function MapPage() {
  const box = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<{ posts: MapPost[]; events: MapEvent[] } | null>(null);
  const [selected, setSelected] = useState<Spot | null>(null);
  const [failed, setFailed] = useState(false);
  const spots = useMemo(() => (data ? groupSpots(data.posts, data.events) : []), [data]);

  useEffect(() => {
    api.get<{ posts: MapPost[]; events: MapEvent[] }>("/posts/map").then(setData).catch(() => setData({ posts: [], events: [] }));
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!el || !data) return;
    let stopped = false;
    let cleanup = () => {};
    (async () => {
      let draw: () => (() => void) | Promise<() => void>;
      try {
        const maps = await loadKakaoMaps();
        draw = () => drawKakao(maps, el, spots, setSelected);
      } catch (e) {
        console.warn("카카오맵 대신 OpenStreetMap 표시:", (e as Error).message);
        draw = () => drawOsm(el, spots, setSelected, () => stopped);
      }
      if (stopped) return;
      cleanup = await draw();
      if (stopped) cleanup(); // 그리는 동안 화면을 떠난 경우
    })().catch((e) => {
      console.error("지도를 표시하지 못했어요", e);
      if (!stopped) setFailed(true);
    });
    return () => {
      stopped = true;
      cleanup();
    };
  }, [data, spots]);

  return (
    <div className="map-page">
      <div className="map-summary">
        {data ? (spots.length ? <>데이트한 곳 <strong>{spots.length}</strong>곳</> : "아직 장소가 있는 추억이 없어요") : "지도 불러오는 중…"}
      </div>
      <div ref={box} className="map-box" />
      {failed && <p className="map-empty muted">지도를 불러오지 못했어요. 잠시 후 다시 열어주세요</p>}
      {data && !failed && !spots.length && (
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
