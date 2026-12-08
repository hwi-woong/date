import { useState, type FormEvent } from "react";
import { api, type User } from "../lib/api";
import { useAuth } from "../lib/auth";

/** 카카오로 가입한 사용자의 아이디(인스타그램 아이디) 설정 */
export default function SetHandlePage() {
  const { user, setUser, logout } = useAuth();
  const [handle, setHandle] = useState("");
  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      setUser(await api.patch<User>("/auth/me", { handle, nickname }));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="auth">
      <h2>아이디를 정해주세요</h2>
      <p className="muted">인스타그램 아이디를 쓰면 연인이 찾기 쉬워요</p>
      <form className="card form" onSubmit={submit}>
        <div className="handle-input">
          <span>@</span>
          <input
            placeholder="인스타그램 아이디"
            value={handle}
            onChange={(e) => setHandle(e.target.value.replace(/^@/, "").toLowerCase())}
            autoCapitalize="none"
            required
          />
        </div>
        <input placeholder="닉네임" value={nickname} onChange={(e) => setNickname(e.target.value)} required maxLength={20} />
        {error && <p className="error">{error}</p>}
        <button className="btn primary">시작하기</button>
      </form>
      <button className="link-btn" onClick={logout}>로그아웃</button>
    </div>
  );
}
