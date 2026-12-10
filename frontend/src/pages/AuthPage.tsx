import { LegalLinks } from "./LegalPage";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { startKakaoLogin } from "../lib/kakao";
import { startGoogleLogin } from "../lib/google";
import { api } from "../lib/api";
import { Wordmark } from "../components/Logo";

export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { login, signup } = useAuth();
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    api.get<{ google: boolean }>("/auth/providers").then((r) => setGoogle(r.google)).catch(() => {});
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(() => (mode === "login" ? login(handle, password) : signup(handle, password, nickname)));
  };

  return (
    <div className="auth">
      <Wordmark size={56} />
      <p className="muted">둘이 함께한 날들을 기록해요</p>
      {import.meta.env.DEV ? (
      <form className="card form" onSubmit={submit}>
        <div className="handle-input">
          <span>@</span>
          <input
            placeholder="인스타그램 아이디"
            value={handle}
            onChange={(e) => setHandle(e.target.value.replace(/^@/, "").toLowerCase())}
            autoCapitalize="none"
            autoComplete="username"
            required
          />
        </div>
        <input
          type="password"
          placeholder="비밀번호 (6자 이상)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
        />
        {mode === "signup" && (
          <input placeholder="닉네임 (연인에게 보일 이름)" value={nickname} onChange={(e) => setNickname(e.target.value)} required maxLength={20} />
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {mode === "login" ? "로그인" : "가입하기"}
        </button>
        <div className="divider"><span>또는</span></div>
        <button type="button" className="btn kakao" disabled={busy} onClick={() => run(startKakaoLogin)}>
          <KakaoIcon /> 카카오로 시작하기
        </button>
        {google && (
          <button type="button" className="btn google" disabled={busy} onClick={() => run(startGoogleLogin)}>
            <GoogleIcon /> Google로 시작하기
          </button>
        )}
        <p className="muted small">개발 모드에서만 아이디 로그인이 보여요</p>
      </form>
      ) : (
        <div className="card form">
          <button type="button" className="btn kakao" disabled={busy} onClick={() => run(startKakaoLogin)}>
            <KakaoIcon /> 카카오로 시작하기
          </button>
          {google && (
            <button type="button" className="btn google" disabled={busy} onClick={() => run(startGoogleLogin)}>
              <GoogleIcon /> Google로 시작하기
            </button>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      )}
      {import.meta.env.DEV &&
        (mode === "login" ? (
          <p>계정이 없으신가요? <Link to="/signup">가입하기</Link></p>
        ) : (
          <p>이미 계정이 있나요? <Link to="/login">로그인</Link></p>
        ))}
      <p className="muted small">처음이면 바로 가입돼요 · 한 번 로그인하면 이 기기에서 자동으로 로그인돼요</p>
      <p className="muted small">시작하면 이용약관과 개인정보 처리방침에 동의하는 것으로 봐요</p>
      <LegalLinks />
    </div>
  );
}

function KakaoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
      <path fill="#000" d="M12 3C6.48 3 2 6.48 2 10.78c0 2.78 1.86 5.22 4.66 6.6l-.95 3.48c-.08.3.26.54.52.37l4.13-2.74c.54.06 1.08.1 1.64.1 5.52 0 10-3.48 10-7.81C22 6.48 17.52 3 12 3z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
