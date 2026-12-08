import { NavLink, Outlet } from "react-router-dom";

const tabs = [
  { to: "/", label: "캘린더", icon: "📅", end: true },
  { to: "/feed", label: "추억", icon: "🖼️" },
  { to: "/upload", label: "올리기", icon: "➕" },
  { to: "/me", label: "우리", icon: "💑" },
];

export default function Layout() {
  return (
    <div className="app">
      <main className="content">
        <Outlet />
      </main>
      <nav className="tabbar">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? "tab active" : "tab")}>
            <span className="tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
