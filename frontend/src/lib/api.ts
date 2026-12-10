export type User = {
  id: string; handle: string | null; nickname: string; avatarUrl: string | null; coupleId: string | null; kakaoLinked: boolean; profileDone: boolean; birthday: string | null; phone: string | null;
};
export type AuthResponse = { accessToken: string; refreshToken: string; user: User };
export type Couple = { id: string; inviteCode: string; startDate: string | null; members: User[] };
/** 장소 (location = 장소 이름) */
export type PlaceFields = {
  location: string | null; address: string | null; lat: number | null; lng: number | null; placeId: string | null;
};
/** 카카오 로컬 API 검색 결과 */
export type PlaceResult = {
  placeId: string | null; name: string; category: string | null; address: string | null;
  lat: number; lng: number; distance: number | null;
};
export type DateEvent = PlaceFields & {
  id: string; title: string; date: string; time: string | null; memo: string | null;
  _count?: { posts: number };
};
export type MediaPreview = { url: string; type: string; sourceType?: string };
export type Media = { id: string; url: string; type: "image" | "video"; order: number; posterUrl?: string };
export type Post = PlaceFields & {
  id: string; date: string; caption: string | null; tags: string[]; createdAt: string;
  author: { id: string; nickname: string; avatarUrl: string | null };
  event: { id: string; title: string } | null;
  media: Media[]; likedByMe: boolean; likeCount: number; commentCount: number;
};
// mediaCount는 기존 백엔드와 함께 배포될 때를 위해 선택 필드로 둔다.
export type PostGridItem = { id: string; media: MediaPreview[]; mediaCount?: number };
export type Comment = { id: string; content: string; createdAt: string; author: Post["author"] };
export type CalendarDay = {
  events: Pick<DateEvent, "id" | "title" | "date" | "time" | "location" | "placeId" | "lat" | "lng">[];
  postCount: number;
  thumbnail: MediaPreview | null;
  /** 그날 사진 최대 4장 (칸을 나눠 표시) */
  thumbnails?: MediaPreview[];
};

/** 백엔드 주소. 개발 중에는 비워두고 vite 프록시 사용, 배포 시 VITE_API_URL 설정 */
export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

const ACCESS_KEY = "hilog.access";
const REFRESH_KEY = "hilog.refresh";

export const tokenStore = {
  access: () => localStorage.getItem(ACCESS_KEY),
  refresh: () => localStorage.getItem(REFRESH_KEY),
  set: (t: { accessToken: string; refreshToken: string }) => {
    localStorage.setItem(ACCESS_KEY, t.accessToken);
    localStorage.setItem(REFRESH_KEY, t.refreshToken);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

/** 리프레시 실패 시 앱 전체에 로그아웃 알림 */
export const LOGOUT_EVENT = "hilog:logout";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function jwtExp(token: string): number {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp * 1000;
  } catch {
    return 0;
  }
}

let refreshing: Promise<string | null> | null = null;

/** 리프레시 토큰으로 새 토큰 쌍 받기 (동시 호출은 하나로 합침) */
function refreshTokens(): Promise<string | null> {
  refreshing ??= (async () => {
    const refreshToken = tokenStore.refresh();
    if (!refreshToken) return null;
    try {
      const res = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (res.status === 401) {
        tokenStore.clear();
        window.dispatchEvent(new Event(LOGOUT_EVENT));
        return null;
      }
      if (!res.ok) return null; // 서버/네트워크 문제면 토큰을 지우지 않음
      const t = await res.json();
      tokenStore.set(t);
      return t.accessToken as string;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** 유효한 액세스 토큰 (만료 30초 전이면 미리 갱신) */
export async function getAccessToken(): Promise<string | null> {
  const access = tokenStore.access();
  if (access && jwtExp(access) - Date.now() > 30_000) return access;
  return (await refreshTokens()) ?? access;
}

async function request<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  const headers: Record<string, string> = {};
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: payload });
  if (res.status === 401 && !retried && tokenStore.refresh() && (await refreshTokens()))
    return request<T>(method, path, body, true);
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message ?? "요청에 실패했습니다");
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>("GET", p),
  post: <T>(p: string, b?: unknown) => request<T>("POST", p, b),
  patch: <T>(p: string, b?: unknown) => request<T>("PATCH", p, b),
  del: <T = void>(p: string) => request<T>("DELETE", p),
};

export type Message = {
  id: string;
  senderId: string;
  text: string | null;
  media: { url: string; type: "image" | "video" } | null;
  post: { id: string; caption: string | null; date: string; thumb: MediaPreview | null } | null;
  hearted: boolean;
  readAt: string | null;
  createdAt: string;
};
