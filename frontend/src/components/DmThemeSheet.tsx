import { useRef, useState } from "react";
import { DM_COLORS, photoToBackground, type DmTheme } from "../lib/dmTheme";

/** DM 배경 고르기 (아래에서 올라오는 창) */
export default function DmThemeSheet({
  value,
  onChange,
  onClose,
}: {
  value: DmTheme;
  onChange: (t: DmTheme) => boolean;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const data = await photoToBackground(file);
      if (!onChange({ kind: "photo", data })) setError("사진이 너무 커서 저장하지 못했어요. 다른 사진을 골라주세요");
      else onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet dm-theme-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h3>채팅방 배경</h3>
        <div className="theme-grid">
          {DM_COLORS.map((c) => {
            const on = value.kind === "color" && value.id === c.id;
            return (
              <button
                key={c.id}
                className={`theme-swatch ${on ? "on" : ""}`}
                onClick={() => onChange({ kind: "color", id: c.id })}
                aria-pressed={on}
              >
                <span className="swatch" style={{ background: c.bg }} />
                <span className="swatch-name">{c.name}</span>
              </button>
            );
          })}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
        <button className="btn" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? "사진 준비 중…" : value.kind === "photo" ? "다른 사진으로 바꾸기" : "앨범에서 사진 고르기"}
        </button>
        {error && <p className="error small">{error}</p>}
        <p className="muted small">배경은 이 휴대폰에서만 바뀌어요. 연인 화면에는 영향이 없어요.</p>
      </div>
    </div>
  );
}
