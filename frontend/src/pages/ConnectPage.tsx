import { useState } from "react";
import { api, type Couple } from "../lib/api";
import { useAuth } from "../lib/auth";

export default function ConnectPage() {
  const { user, refresh, logout } = useAuth();
  const [startDate, setStartDate] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="auth">
      <h2>반가워요, {user?.nickname}님</h2>
      <p className="muted">연인과 커플 공간을 연결해주세요</p>

      <section className="card form">
        <h3>새 커플 공간 만들기</h3>
        <label className="field">
          <span>사귄 날 (선택)</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <button className="btn primary" onClick={() => run(() => api.post<Couple>("/couple", { startDate: startDate || undefined }))}>
          만들고 초대 코드 받기
        </button>
        <p className="muted small">만든 뒤 ‘우리’ 탭에서 초대 코드를 확인해 연인에게 보내주세요. (인스타 DM으로 보내도 좋아요)</p>
      </section>

      <section className="card form">
        <h3>초대 코드로 합류하기</h3>
        <input placeholder="초대 코드 8자리" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} />
        <button className="btn" disabled={!code} onClick={() => run(() => api.post<Couple>("/couple/join", { code }))}>
          합류하기
        </button>
      </section>

      {error && <p className="error">{error}</p>}
      <button className="link-btn" onClick={logout}>
        로그아웃
      </button>
    </div>
  );
}
