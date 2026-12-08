import { useEffect, useState } from "react";
import { LogoMark } from "./Logo";

/** 앱 시작 시 2초간 보이는 hilog 랜딩 화면 */
export default function Splash({ duration = 2000, onDone }: { duration?: number; onDone: () => void }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const fade = setTimeout(() => setLeaving(true), duration - 300);
    const done = setTimeout(onDone, duration);
    return () => {
      clearTimeout(fade);
      clearTimeout(done);
    };
  }, [duration, onDone]);

  return (
    <div className={`splash ${leaving ? "leaving" : ""}`} aria-hidden>
      <div className="splash-center">
        <LogoMark size={96} />
      </div>
      <div className="splash-footer">
        <span className="muted small">from</span>
        <span className="splash-from">hilog</span>
      </div>
    </div>
  );
}
