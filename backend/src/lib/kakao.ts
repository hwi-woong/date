import { HttpError } from "./http.js";

const cfg = () => ({
  clientId: process.env.KAKAO_REST_API_KEY ?? "",
  clientSecret: process.env.KAKAO_CLIENT_SECRET ?? "",
  redirectUri: process.env.KAKAO_REDIRECT_URI ?? "http://localhost:5173/auth/kakao/callback",
});

export const kakaoEnabled = () => Boolean(cfg().clientId);

export function kakaoAuthorizeUrl(state: string) {
  const { clientId, redirectUri } = cfg();
  const q = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: "code", state });
  return `https://kauth.kakao.com/oauth/authorize?${q}`;
}

export type KakaoProfile = { id: string; nickname: string | null; avatarUrl: string | null };

/** 인가 코드 → 카카오 액세스 토큰 → 사용자 정보 */
export async function kakaoProfileFromCode(code: string): Promise<KakaoProfile> {
  const { clientId, clientSecret, redirectUri } = cfg();
  const body = new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, redirect_uri: redirectUri, code });
  if (clientSecret) body.set("client_secret", clientSecret);

  const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body,
  });
  if (!tokenRes.ok) throw new HttpError(401, "카카오 인증에 실패했습니다");
  const { access_token } = (await tokenRes.json()) as { access_token: string };

  const meRes = await fetch("https://kapi.kakao.com/v2/user/me", {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!meRes.ok) throw new HttpError(401, "카카오 사용자 정보를 가져오지 못했습니다");
  const me = (await meRes.json()) as {
    id: number;
    kakao_account?: { profile?: { nickname?: string; profile_image_url?: string; is_default_image?: boolean } };
  };
  const profile = me.kakao_account?.profile;
  return {
    id: String(me.id),
    nickname: profile?.nickname ?? null,
    avatarUrl: profile && !profile.is_default_image ? profile.profile_image_url ?? null : null,
  };
}

/* ───────── 카카오 로컬 API (장소 검색 / 좌표→주소) ───────── */

export type Place = {
  placeId: string | null;
  name: string;
  category: string | null;
  address: string | null;
  lat: number;
  lng: number;
  distance: number | null; // m
};

type KakaoPlaceDoc = {
  id: string; place_name: string; category_name: string; category_group_name: string;
  address_name: string; road_address_name: string; x: string; y: string; distance?: string;
};

export function toPlace(d: KakaoPlaceDoc): Place {
  return {
    placeId: d.id,
    name: d.place_name,
    // "음식점 > 카페 > 커피전문점" → "커피전문점"
    category: d.category_name ? d.category_name.split(">").pop()!.trim() : d.category_group_name || null,
    address: d.road_address_name || d.address_name || null,
    lat: Number(d.y),
    lng: Number(d.x),
    distance: d.distance ? Number(d.distance) : null,
  };
}

async function localApi<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  if (!kakaoEnabled()) throw new HttpError(503, "장소 검색은 카카오 키를 설정한 뒤 사용할 수 있어요");
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const res = await fetch(`https://dapi.kakao.com${path}?${q}`, {
    headers: { Authorization: `KakaoAK ${cfg().clientId}` },
  });
  if (!res.ok) throw new HttpError(502, "장소 정보를 불러오지 못했어요");
  return (await res.json()) as T;
}

/** 장소명 키워드 검색 (좌표가 있으면 거리 함께 반환) */
export async function searchPlaces(query: string, lat?: number, lng?: number) {
  const r = await localApi<{ documents: KakaoPlaceDoc[] }>("/v2/local/search/keyword.json", {
    query, x: lng, y: lat, size: 15,
  });
  return r.documents.map(toPlace);
}

// 데이트 장소로 쓸 만한 카테고리: 음식점, 카페, 관광명소, 문화시설
const DATE_CATEGORIES = ["FD6", "CE7", "AT4", "CT1"];

/** 현재 위치 주변 장소 + 현재 위치 주소 */
export async function nearbyPlaces(lat: number, lng: number) {
  const [addr, ...lists] = await Promise.all([
    localApi<{ documents: { address?: { address_name: string }; road_address?: { address_name: string; building_name: string } | null }[] }>(
      "/v2/local/geo/coord2address.json", { x: lng, y: lat },
    ),
    ...DATE_CATEGORIES.map((code) =>
      localApi<{ documents: KakaoPlaceDoc[] }>("/v2/local/search/category.json", {
        category_group_code: code, x: lng, y: lat, radius: 1000, sort: "distance", size: 10,
      }),
    ),
  ]);

  const doc = addr.documents[0];
  const address = doc?.road_address?.address_name || doc?.address?.address_name || null;
  const current: Place = {
    placeId: null,
    name: doc?.road_address?.building_name || address || "현재 위치",
    category: "현재 위치",
    address,
    lat,
    lng,
    distance: 0,
  };

  const seen = new Set<string>();
  const places = lists
    .flatMap((l) => l.documents.map(toPlace))
    .filter((p) => (seen.has(p.placeId!) ? false : (seen.add(p.placeId!), true)))
    .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0))
    .slice(0, 20);

  return { current, places };
}
