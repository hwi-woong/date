import { Link, useNavigate } from "react-router-dom";

/** 운영자 정보: 실제 이름·연락처로 바꿔 주세요 */
const OPERATOR = "hilog 운영자";
// 연락 메일: Vercel 환경 변수 VITE_CONTACT_EMAIL (없으면 GitHub 문의)
const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim();
const CONTACT_URL = CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}` : "https://github.com/hwi-woong/date/issues";
const CONTACT_LABEL = CONTACT_EMAIL || "GitHub 문의 (github.com/hwi-woong/date/issues)";
const EFFECTIVE = "2026년 12월 10일";

export default function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const navigate = useNavigate();
  return (
    <div className="page legal">
      <div className="sub-head">
        <button type="button" className="back-btn" onClick={() => navigate(-1)} aria-label="뒤로">‹</button>
        <h2 className="page-title">{kind === "terms" ? "이용약관" : "개인정보 처리방침"}</h2>
      </div>
      {kind === "terms" ? <Terms /> : <Privacy />}
      <p className="muted small">시행일: {EFFECTIVE}</p>
      <p className="small">
        <Link to={kind === "terms" ? "/privacy" : "/terms"}>{kind === "terms" ? "개인정보 처리방침 보기" : "이용약관 보기"}</Link>
      </p>
    </div>
  );
}

function Contact() {
  return <a href={CONTACT_URL} target="_blank" rel="noreferrer">{CONTACT_LABEL}</a>;
}

function Terms() {
  return (
    <article>
      <h3>제1조 (목적)</h3>
      <p>이 약관은 {OPERATOR}(이하 "운영자")가 제공하는 커플 기록 서비스 hilog(이하 "서비스")를 이용하는 조건과 절차, 운영자와 이용자의 권리·의무를 정합니다.</p>

      <h3>제2조 (서비스 내용)</h3>
      <p>서비스는 연인 두 사람이 하나의 커플 공간에서 사진·동영상·글·일정·장소를 기록하고, 서로 메시지(DM)와 알림을 주고받을 수 있는 기능을 제공합니다. 서비스는 무료이며, 운영자는 서비스의 내용을 바꾸거나 일부를 중단할 수 있습니다.</p>

      <h3>제3조 (가입과 계정)</h3>
      <ul>
        <li>이용자는 카카오 또는 구글 계정으로 가입·로그인합니다. 같은 사람이라도 카카오와 구글로 각각 가입하면 서로 다른 계정이 됩니다.</li>
        <li>만 14세 미만은 가입할 수 없습니다.</li>
        <li>계정은 본인만 사용해야 하며, 다른 사람에게 빌려주거나 넘길 수 없습니다.</li>
      </ul>

      <h3>제4조 (커플 공간)</h3>
      <p>커플 공간에 올린 게시물·댓글·메시지·일정은 연결된 두 사람에게 모두 보입니다. 게시물의 장소는 두 사람 모두 고칠 수 있고, 글과 해시태그는 올린 사람만 고칠 수 있습니다.</p>

      <h3>제5조 (이용자의 게시물)</h3>
      <ul>
        <li>이용자가 올린 사진·글 등의 권리는 이용자에게 있습니다. 운영자는 서비스 제공(저장, 미리보기 이미지 생성, 두 사람에게 보여주기)에 필요한 범위에서만 이를 사용합니다.</li>
        <li>다른 사람의 권리를 침해하거나 법령에 어긋나는 내용(타인의 사진을 동의 없이 올리는 것 포함)은 올릴 수 없습니다. 이런 내용은 운영자가 삭제할 수 있습니다.</li>
      </ul>

      <h3>제6조 (금지 행위)</h3>
      <p>서비스를 해킹하거나 비정상적으로 접근하는 행위, 자동화된 방법으로 대량 요청을 보내는 행위, 다른 사람의 계정을 쓰는 행위를 금지합니다.</p>

      <h3>제7조 (탈퇴와 이용 제한)</h3>
      <p>이용자는 언제든 앱의 설정 → 회원 탈퇴에서 직접 탈퇴할 수 있으며, 탈퇴하면 이용자의 계정과 기록이 바로 삭제됩니다(연인의 기록은 연인에게 남습니다). 앱을 쓸 수 없는 경우 <Contact />로 요청할 수 있습니다. 이 약관을 어긴 경우 운영자는 이용을 제한할 수 있습니다.</p>

      <h3>제8조 (책임의 한계)</h3>
      <p>운영자는 천재지변, 외부 서비스(카카오, 호스팅·저장소 업체 등)의 장애처럼 운영자가 통제할 수 없는 사유로 생긴 손해에 책임지지 않습니다. 소중한 사진·동영상은 원본을 따로 보관해 주세요.</p>

      <h3>제9조 (약관 변경)</h3>
      <p>약관을 바꿀 때는 시행 7일 전(이용자에게 불리한 변경은 30일 전)부터 서비스 안에 알립니다.</p>

      <h3>제10조 (문의·분쟁)</h3>
      <p>서비스 이용 문의는 <Contact />로 해 주세요. 이 약관은 대한민국 법을 따릅니다.</p>
    </article>
  );
}

function Privacy() {
  return (
    <article>
      <p>{OPERATOR}(이하 "운영자")는 「개인정보 보호법」에 따라 이용자의 개인정보를 보호하고, 관련 고충을 빠르게 처리하기 위해 다음과 같이 처리방침을 둡니다.</p>

      <h3>1. 수집하는 항목과 목적</h3>
      <table className="legal-table">
        <thead><tr><th>항목</th><th>목적</th></tr></thead>
        <tbody>
          <tr><td>카카오 회원번호 또는 구글 계정 고유번호 (이메일은 받지 않음)</td><td>가입·로그인, 본인 계정 구분</td></tr>
          <tr><td>닉네임, 프로필 사진(가입 시 카카오·구글에서 받은 것 또는 직접 올린 것), 인스타그램 아이디(선택)</td><td>프로필 표시</td></tr>
          <tr><td>생일(선택, 월·일)</td><td>생일 축하 알림, 캘린더 표시</td></tr>
          <tr><td>휴대폰 번호(선택)</td><td>DM의 통화 버튼 (연인에게만 보임)</td></tr>
          <tr><td>사진·동영상·글·댓글·메시지·일정·해시태그</td><td>커플 기록 서비스 제공</td></tr>
          <tr><td>장소 이름·주소·좌표(선택)</td><td>장소 표시, 데이트 지도, 장소 검색</td></tr>
          <tr><td>현재 위치(이용자가 누를 때만, 저장하지 않음)</td><td>주변 장소 검색</td></tr>
          <tr><td>알림 구독 정보(기기별)</td><td>휴대폰 알림 보내기</td></tr>
          <tr><td>접속 기록, IP, 로그인 유지 토큰</td><td>로그인 유지, 보안, 오류 확인</td></tr>
        </tbody>
      </table>

      <h3>2. 보관 기간</h3>
      <p>탈퇴할 때까지 보관하며, 탈퇴하면 바로 삭제합니다(내 게시물·사진·댓글·좋아요·보낸 메시지 포함. 연인의 기록과 내가 만든 일정은 커플 공간에 남습니다). 로그인 유지 토큰은 최대 60일, 서버 접속 기록은 호스팅 업체 정책에 따라 짧게 보관 후 삭제됩니다. 법령에서 따로 보관을 정한 경우에는 그 기간 동안 보관합니다.</p>

      <h3>3. 제3자 제공</h3>
      <p>운영자는 이용자의 개인정보를 다른 사람이나 회사에 제공하지 않습니다. 단, 커플로 연결된 연인에게는 서비스 특성상 프로필과 커플 공간의 기록이 보입니다. 법령에 따른 요청이 있는 경우는 예외입니다.</p>

      <h3>4. 처리 위탁과 국외 이전</h3>
      <p>서비스 운영을 위해 아래 업체에 처리를 맡기며, 일부는 국외에 저장됩니다.</p>
      <table className="legal-table">
        <thead><tr><th>업체 (국가)</th><th>맡기는 일</th></tr></thead>
        <tbody>
          <tr><td>Supabase Inc. (싱가포르 리전)</td><td>데이터베이스, 사진·동영상 저장</td></tr>
          <tr><td>Render Services, Inc. (싱가포르 리전)</td><td>서버 운영</td></tr>
          <tr><td>Vercel Inc. (미국 등 전 세계 CDN)</td><td>앱 화면 전송</td></tr>
          <tr><td>카카오 (대한민국)</td><td>로그인, 장소 검색, 지도 표시</td></tr>
          <tr><td>Google LLC (미국)</td><td>구글 로그인</td></tr>
          <tr><td>Apple·Google·Mozilla 등 브라우저 알림 서비스</td><td>휴대폰 알림 전달 (알림 내용 일부)</td></tr>
        </tbody>
      </table>
      <p className="small muted">국외 이전 시기와 방법: 서비스 이용 시 네트워크로 전송. 이전을 원하지 않으면 탈퇴를 요청할 수 있으나, 이 경우 서비스 이용이 어렵습니다.</p>

      <h3>5. 이용자의 권리</h3>
      <p>이용자는 언제든 자신의 개인정보를 보거나 고칠 수 있고(프로필 편집, 게시물 수정·삭제), 처리 정지와 삭제를 요청할 수 있습니다. 탈퇴는 앱의 설정 → 회원 탈퇴에서 바로 할 수 있고, 그 밖의 요청은 <Contact />로 해 주세요.</p>

      <h3>6. 파기 방법</h3>
      <p>전자 파일 형태의 정보는 복구할 수 없는 방법으로 삭제합니다.</p>

      <h3>7. 안전성 확보 조치</h3>
      <p>모든 통신은 HTTPS로 암호화하며, 사진·동영상은 비공개 저장소에 두고 짧은 시간만 유효한 주소로만 보여줍니다. 접근 권한은 운영자로 제한합니다.</p>

      <h3>8. 자동 수집 장치</h3>
      <p>쿠키는 쓰지 않습니다. 로그인 유지와 화면 설정(채팅방 배경 등)을 위해 기기 저장소(localStorage)를 사용하며, 브라우저 설정에서 지울 수 있습니다.</p>

      <h3>9. 만 14세 미만</h3>
      <p>만 14세 미만 아동의 가입을 받지 않습니다.</p>

      <h3>10. 개인정보 보호책임자</h3>
      <p>책임자: {OPERATOR}<br />연락처: <Contact /></p>
      <p className="small muted">개인정보 침해 신고·상담: 개인정보침해신고센터(privacy.kisa.or.kr, 국번 없이 118), 개인정보분쟁조정위원회(kopico.go.kr, 1833-6972)</p>

      <h3>11. 처리방침 변경</h3>
      <p>내용이 바뀌면 시행 7일 전부터 서비스 안에 알립니다.</p>
    </article>
  );
}

/** 로그인·설정 화면 아래 링크 */
export function LegalLinks() {
  return (
    <p className="legal-links">
      <Link to="/terms">이용약관</Link>
      <span aria-hidden>·</span>
      <Link to="/privacy"><strong>개인정보 처리방침</strong></Link>
    </p>
  );
}
