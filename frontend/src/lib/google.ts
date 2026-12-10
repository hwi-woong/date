import { api } from "./api";

const STATE_KEY = "hilog.google.state";

/** 구글 로그인 페이지로 이동 (CSRF 방지용 state 저장) */
export async function startGoogleLogin() {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, state);
  const { url } = await api.get<{ url: string }>(`/auth/google/url?state=${state}`);
  window.location.href = url;
}

export function consumeGoogleState(state: string | null) {
  const saved = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  return Boolean(saved && state && saved === state);
}
