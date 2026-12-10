import { LegalLinks } from "./LegalPage";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { startKakaoLogin } from "../lib/kakao";
import { Wordmark } from "../components/Logo";

export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { login, signup } = useAuth();
  const [handle, setHandle] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
        <p className="muted small">개발 모드에서만 아이디 로그인이 보여요</p>
      </form>
      ) : (
        <div className="card form">
          <button type="button" className="btn kakao" disabled={busy} onClick={() => run(startKakaoLogin)}>
            <KakaoIcon /> 카카오로 시작하기
          </button>
          {error && <p className="error">{error}</p>}
        </div>
      )}
      {import.meta.env.DEV &&
        (mode === "login" ? (
          <p>계정이 없으신가요? <Link to="/signup">가입하기</Link></p>
        ) : (
          <p>이미 계정이 있나요? <Link to="/login">로그인</Link></p>
        ))}
      <p className="muted small">처음이면 카카오로 바로 가입돼요 · 한 번 로그인하면 이 기기에서 자동으로 로그인돼요</p>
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
