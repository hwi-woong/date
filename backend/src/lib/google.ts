import { HttpError } from "./http.js";

/** 구글 로그인 (OAuth 2.0 인가 코드). 이메일은 받지 않고 고유번호·이름·사진만 */
const cfg = () => ({
  clientId: process.env.GOOGLE_CLIENT_ID ?? "",
  clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  redirectUri: process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:5173/auth/google/callback",
});

export const googleEnabled = () => Boolean(cfg().clientId && cfg().clientSecret);

export function googleAuthorizeUrl(state: string) {
  const { clientId, redirectUri } = cfg();
  const q = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: "code", scope: "openid profile",
    state, prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export type GoogleProfile = { id: string; nickname: string | null; avatarUrl: string | null };

/** 인가 코드 → 구글 액세스 토큰 → 사용자 정보 */
export async function googleProfileFromCode(code: string): Promise<GoogleProfile> {
  const { clientId, clientSecret, redirectUri } = cfg();
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, code }),
  });
  if (!tokenRes.ok) throw new HttpError(401, "구글 인증에 실패했습니다");
  const { access_token } = (await tokenRes.json()) as { access_token: string };

  const meRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${access_token}` },
  });
  if (!meRes.ok) throw new HttpError(401, "구글 사용자 정보를 가져오지 못했습니다");
  const me = (await meRes.json()) as { sub: string; name?: string; given_name?: string; picture?: string };
  return { id: me.sub, nickname: me.name || me.given_name || null, avatarUrl: me.picture ?? null };
}
