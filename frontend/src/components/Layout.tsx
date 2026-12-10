import { Link, NavLink, Outlet } from "react-router-dom";
import { useRealtime } from "../lib/realtime";
import { Wordmark } from "./Logo";
import { BellIcon, CalendarIcon, CoupleIcon, HeartOutline, PaperPlane, PhotoIcon, PlusSquare, SearchIcon, MapIcon } from "./Icons";

const Badge = ({ n }: { n: number }) => (n > 0 ? <span className="badge">{n > 99 ? "99+" : n}</span> : null);

export default function Layout() {
  const { unread, activityUnread } = useRealtime();
  const tabs = [
    { to: "/", label: "캘린더", icon: <span className="tab-icon svg"><CalendarIcon size={22} /></span>, end: true },
    { to: "/feed", label: "추억", icon: <span className="tab-icon svg"><PhotoIcon size={22} /></span> },
    { to: "/upload", label: "올리기", icon: <span className="tab-icon svg"><PlusSquare size={22} /></span> },
    { to: "/dm", label: "DM", icon: <span className="tab-icon svg"><PaperPlane size={22} /><Badge n={unread} /></span> },
    { to: "/me", label: "우리", icon: <span className="tab-icon svg"><CoupleIcon size={22} /></span> },
  ];
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="topbar-logo"><Wordmark size={30} /></Link>
        <div className="top-actions">
          <Link to="/search" className="top-btn" aria-label="검색">
            <SearchIcon size={25} />
          </Link>
          <Link to="/map" className="top-btn" aria-label="데이트 지도">
            <MapIcon size={25} />
          </Link>
          <Link to="/settings/notifications" className="top-btn" aria-label="설정">
            <BellIcon size={25} />
          </Link>
          <Link to="/activity" className="top-btn" aria-label={activityUnread ? `알림, 새 알림 ${activityUnread}개` : "알림"}>
          <HeartOutline size={26} />
          <Badge n={activityUnread} />
          </Link>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
      <nav className="tabbar">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) => (isActive ? "tab active" : "tab")}
            aria-label={t.to === "/dm" && unread ? `DM, 안 읽은 메시지 ${unread}개` : undefined}
          >
            {t.icon}
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
