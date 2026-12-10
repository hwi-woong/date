import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { consumeGoogleState } from "../lib/google";

export default function GoogleCallbackPage() {
  const [params] = useSearchParams();
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const started = useRef(false); // StrictMode에서 인가 코드를 두 번 쓰지 않도록

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get("code");
    if (params.get("error") || !code) return setError("구글 로그인이 취소되었어요");
    if (!consumeGoogleState(params.get("state"))) return setError("잘못된 로그인 요청입니다. 다시 시도해주세요");
    loginWithGoogle(code)
      .then(() => navigate("/", { replace: true }))
      .catch((e) => setError(e.message));
  }, [params, loginWithGoogle, navigate]);

  return (
    <div className="auth">
      {error ? (
        <>
          <p className="error">{error}</p>
          <Link to="/login">로그인으로 돌아가기</Link>
        </>
      ) : (
        <p className="muted">구글 로그인 중…</p>
      )}
    </div>
  );
}
