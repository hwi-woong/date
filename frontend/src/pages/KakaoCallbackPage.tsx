import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { consumeKakaoState } from "../lib/kakao";

export default function KakaoCallbackPage() {
  const [params] = useSearchParams();
  const { loginWithKakao } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const started = useRef(false); // StrictMode에서 인가 코드를 두 번 쓰지 않도록

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get("code");
    if (params.get("error") || !code) return setError("카카오 로그인이 취소되었어요");
    if (!consumeKakaoState(params.get("state"))) return setError("잘못된 로그인 요청입니다. 다시 시도해주세요");
    loginWithKakao(code)
      .then(() => navigate("/", { replace: true }))
      .catch((e) => setError(e.message));
  }, [params, loginWithKakao, navigate]);

  return (
    <div className="auth">
      {error ? (
        <>
          <p className="error">{error}</p>
          <Link to="/login">로그인으로 돌아가기</Link>
        </>
      ) : (
        <p className="muted">카카오 로그인 중…</p>
      )}
    </div>
  );
}
