import { useNavigate } from "react-router-dom";
import PushToggle from "../components/PushToggle";

/** 상단 종 아이콘 → 알림 설정 */
export default function NotificationSettingsPage() {
  const navigate = useNavigate();
  return (
    <div className="page">
      <div className="sub-head">
        <button type="button" className="back-btn" onClick={() => navigate(-1)} aria-label="뒤로">‹</button>
        <h2 className="page-title">알림 설정</h2>
      </div>
      <PushToggle />
      <p className="muted small">
        켜 두면 앱을 닫아도 연인의 DM·좋아요·댓글·새 추억·새 일정을 휴대폰 알림으로 받아요.
        이 기기에서만 적용돼요.
      </p>
    </div>
  );
}
