import { useNavigate } from "react-router-dom";
import PushToggle from "../components/PushToggle";
import { useAuth } from "../lib/auth";
import { Link } from "react-router-dom";
import { useState } from "react";
import DeleteAccountSheet from "../components/DeleteAccountSheet";

/** 상단 종 아이콘 → 알림 설정 */
export default function NotificationSettingsPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [deleting, setDeleting] = useState(false);
  return (
    <div className="page">
      <div className="sub-head">
        <button type="button" className="back-btn" onClick={() => navigate(-1)} aria-label="뒤로">‹</button>
        <h2 className="page-title">설정</h2>
      </div>
      <PushToggle />
      <p className="muted small">
        켜 두면 앱을 닫아도 연인의 DM·좋아요·댓글·새 추억·새 일정을 휴대폰 알림으로 받아요.
        이 기기에서만 적용돼요.
      </p>
      <div className="settings-section">
        <h3>계정</h3>
        <button
          className="btn full logout-btn"
          onClick={() => confirm("로그아웃할까요?") && logout()}
        >
          로그아웃
        </button>
      </div>
      <div className="settings-section">
        <h3>정보</h3>
        <Link to="/terms" className="settings-row">이용약관 <span>›</span></Link>
        <Link to="/privacy" className="settings-row">개인정보 처리방침 <span>›</span></Link>
      </div>
      <button className="link-btn muted delete-account-link" onClick={() => setDeleting(true)}>회원 탈퇴</button>
      {deleting && <DeleteAccountSheet onClose={() => setDeleting(false)} />}
    </div>
  );
}
