import { useState, type FormEvent } from "react";
import { api, type User } from "../lib/api";
import { useAuth } from "../lib/auth";
import Avatar from "../components/Avatar";
import BirthdayInput from "../components/BirthdayInput";

/** 카카오 가입 직후 프로필 설정: 닉네임(필수) · 인스타그램 아이디(선택, 건너뛰기 가능) */
export default function SetHandlePage() {
  const { user, setUser, logout } = useAuth();
  const [handle, setHandle] = useState(user?.handle ?? "");
  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [birthday, setBirthday] = useState(user?.birthday ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const finish = async (withHandle: boolean) => {
    setError("");
    if (birthday.includes("00")) return setError("생일은 월과 일을 모두 골라주세요");
    setBusy(true);
    try {
      setUser(
        await api.patch<User>("/auth/me", {
          nickname,
          ...(withHandle && handle ? { handle } : {}),
          ...(birthday ? { birthday } : {}),
          profileDone: true,
        }),
      );
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    finish(true);
  };

  return (
    <div className="auth">
      {user && <Avatar user={{ nickname: nickname || user.nickname, avatarUrl: user.avatarUrl }} size={80} />}
      <h2>프로필을 정해주세요</h2>
      <p className="muted">연인에게 보일 이름이에요. 사진은 나중에 바꿀 수 있어요</p>
      <form className="card form" onSubmit={submit}>
        <label className="field">
          <span>닉네임</span>
          <input value={nickname} onChange={(e) => setNickname(e.target.value)} required maxLength={20} />
        </label>
        <label className="field">
          <span>인스타그램 아이디 (선택)</span>
          <div className="handle-input">
            <span>@</span>
            <input
              placeholder="instagram_id"
              value={handle}
              onChange={(e) => setHandle(e.target.value.replace(/^@/, "").toLowerCase())}
              autoCapitalize="none"
            />
          </div>
        </label>
        <label className="field">
          <span>생일 (선택) · 생일에 축하 알림을 보내드려요</span>
          <BirthdayInput value={birthday} onChange={setBirthday} />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy || !nickname.trim()}>시작하기</button>
        <button type="button" className="link-btn muted" disabled={busy || !nickname.trim()} onClick={() => finish(false)}>
          인스타 아이디는 나중에 입력할게요
        </button>
      </form>
      <button className="link-btn" onClick={logout}>로그아웃</button>
    </div>
  );
}
