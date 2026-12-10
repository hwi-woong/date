import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, type User } from "../lib/api";
import { useAuth } from "../lib/auth";
import { uploadAvatar } from "../lib/upload";
import Avatar from "../components/Avatar";
import BirthdayInput from "../components/BirthdayInput";

/** 내 프로필 편집: 사진 · 닉네임 · 인스타그램 아이디 */
export default function ProfileEditPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [nickname, setNickname] = useState(user?.nickname ?? "");
  const [handle, setHandle] = useState(user?.handle ?? "");
  const [birthday, setBirthday] = useState(user?.birthday ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  if (!user) return null;

  const changePhoto = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setPhotoBusy(true);
    try {
      const avatarKey = await uploadAvatar(file);
      setUser(await api.patch<User>("/auth/me", { avatarKey }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removePhoto = async () => {
    setError("");
    setPhotoBusy(true);
    try {
      setUser(await api.patch<User>("/auth/me", { avatarKey: null }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (birthday.includes("00")) return setError("생일은 월과 일을 모두 골라주세요");
    setSaving(true);
    try {
      setUser(await api.patch<User>("/auth/me", { nickname, handle: handle || null, birthday: birthday || null, phone: phone.trim() || null }));
      navigate("/me");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="sub-head">
        <button type="button" className="back-btn" onClick={() => navigate(-1)} aria-label="뒤로">‹</button>
        <h2 className="page-title">프로필 편집</h2>
      </div>

      <section className="profile-photo">
        <button type="button" className="my-avatar" onClick={() => fileRef.current?.click()} disabled={photoBusy} aria-label="프로필 사진 바꾸기">
          <Avatar user={user} size={96} />
          {photoBusy && <span className="avatar-busy">…</span>}
        </button>
        <div className="photo-actions">
          <button type="button" className="link-btn" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
            사진 바꾸기
          </button>
          {user.avatarUrl && (
            <button type="button" className="link-btn muted" onClick={removePhoto} disabled={photoBusy}>
              사진 삭제
            </button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => changePhoto(e.target.files?.[0])} />
      </section>

      <form className="card form" onSubmit={save}>
        <label className="field">
          <span>닉네임</span>
          <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} required />
        </label>
        <label className="field">
          <span>인스타그램 아이디 (선택)</span>
          <div className="handle-input">
            <span>@</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value.replace(/^@/, "").toLowerCase())}
              placeholder="instagram_id"
              autoCapitalize="none"
            />
          </div>
        </label>
        <label className="field">
          <span>생일 (선택) · 생일에 축하 알림을 보내드려요</span>
          <BirthdayInput value={birthday} onChange={setBirthday} />
        </label>
        <label className="field">
          <span>전화번호 (선택) · 연인에게만 보이고, DM에서 바로 전화할 수 있어요</span>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="010-1234-5678"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={20}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={saving}>{saving ? "저장 중…" : "저장"}</button>
      </form>

      <p className="muted small">{user.kakaoLinked ? "카카오 계정으로 로그인 중이에요." : "테스트 계정으로 로그인 중이에요."}</p>
    </div>
  );
}
