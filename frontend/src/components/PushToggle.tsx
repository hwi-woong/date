import { useEffect, useState } from "react";
import { disablePush, enablePush, getPushState, pushDiagnostics, type PushState } from "../lib/push";

const hint: Partial<Record<PushState, string>> = {
  "ios-install": "아이폰은 Safari 공유 버튼 → ‘홈 화면에 추가’ 후, 홈 화면의 hilog 앱에서 알림을 켤 수 있어요.",
  unsupported: "이 브라우저는 알림을 지원하지 않아요.",
  "server-off": "알림 기능이 아직 서버에 설정되지 않았어요.",
  denied: "알림이 차단돼 있어요. 휴대폰 설정에서 hilog 알림을 허용해주세요.",
};

/** 휴대폰 알림 켜기/끄기 */
export default function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [diag, setDiag] = useState("");

  useEffect(() => {
    getPushState()
      .then(setState)
      .catch((e) => {
        setState("off");
        setError((e as Error).message || "알림 상태를 확인하지 못했어요");
      });
    pushDiagnostics().then(setDiag).catch(() => {});
  }, []);

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      setState(state === "on" ? await disablePush() : await enablePush());
    } catch (e) {
      setError((e as Error).message || "알림을 설정하지 못했어요");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card push-card">
      <div className="row between">
        <div>
          <strong>휴대폰 알림</strong>
          <p className="muted small">연인의 DM·좋아요·댓글·새 추억을 알려드려요</p>
        </div>
        {(state === "on" || state === "off") && (
          <button className={`switch ${state === "on" ? "on" : ""}`} onClick={toggle} disabled={busy} role="switch" aria-checked={state === "on"} aria-label="휴대폰 알림" />
        )}
      </div>
      {state && hint[state] && <p className="small muted push-hint">{hint[state]}</p>}
      {!state && <p className="small muted push-hint">알림 상태 확인 중…</p>}
      {error && <p className="error small">{error}</p>}
      {diag && <p className="push-diag">{diag}</p>}
    </section>
  );
}
