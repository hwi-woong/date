import type { PlaceFields, PlaceResult } from "./api";

export const emptyPlace: PlaceFields = { location: null, address: null, lat: null, lng: null, placeId: null };

export const fromResult = (r: PlaceResult): PlaceFields => ({
  location: r.name, address: r.address, lat: r.lat, lng: r.lng, placeId: r.placeId,
});

/** 카카오맵에서 열기 링크 */
export function mapLink(p: Partial<PlaceFields>): string | null {
  if (!p.location) return null;
  if (p.placeId) return `https://place.map.kakao.com/${p.placeId}`;
  if (p.lat != null && p.lng != null)
    return `https://map.kakao.com/link/map/${encodeURIComponent(p.location)},${p.lat},${p.lng}`;
  return `https://map.kakao.com/link/search/${encodeURIComponent(p.location)}`;
}

export const formatDistance = (m: number | null) =>
  m == null ? "" : m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`;

/** 브라우저 현재 위치 */
export function currentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("이 브라우저는 위치 정보를 지원하지 않아요"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(new Error(err.code === err.PERMISSION_DENIED ? "위치 권한을 허용해주세요" : "현재 위치를 가져오지 못했어요")),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}
