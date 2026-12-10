import { useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

/** 회원 탈퇴 확인 창 */
export default function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const { logout } = useAuth();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/me/delete", { confirm: text.trim() });
      logout();
      alert("탈퇴가 완료됐어요. 그동안 hilog를 써 주셔서 고마워요.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "탈퇴하지 못했어요");
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={busy ? undefined : onClose}>
      <div className="sheet delete-account-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3 className="sheet-title">회원 탈퇴</h3>
        <ul className="delete-account-list">
          <li>내가 올린 <strong>추억(사진·영상)</strong>, 댓글, 좋아요, 내가 보낸 <strong>DM</strong>이 모두 지워져요.</li>
          <li>연인의 기록과 커플 공간은 연인에게 그대로 남아요. 내가 만든 일정도 연인에게 남아요.</li>
          <li>혼자 쓰던 공간이면 커플 공간도 함께 지워져요.</li>
          <li><strong>지운 기록은 되돌릴 수 없어요.</strong> 필요한 사진은 미리 저장해 두세요.</li>
        </ul>
        <label className="field">
          <span>계속하려면 <strong>탈퇴</strong>라고 입력해 주세요</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="탈퇴" autoComplete="off" />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="sheet-actions">
          <button className="btn" disabled={busy} onClick={onClose}>취소</button>
          <button className="btn danger" disabled={busy || text.trim() !== "탈퇴"} onClick={submit}>
            {busy ? "지우는 중…" : "탈퇴하기"}
          </button>
        </div>
      </div>
    </div>
  );
}
