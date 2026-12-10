import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import Layout from "./components/Layout";
import AuthPage from "./pages/AuthPage";
import KakaoCallbackPage from "./pages/KakaoCallbackPage";
import GoogleCallbackPage from "./pages/GoogleCallbackPage";
import SetHandlePage from "./pages/SetHandlePage";
import ConnectPage from "./pages/ConnectPage";
import CalendarPage from "./pages/CalendarPage";
import FeedPage from "./pages/FeedPage";
import UploadPage from "./pages/UploadPage";
import PostPage from "./pages/PostPage";
import ProfilePage from "./pages/ProfilePage";
import DmPage from "./pages/DmPage";
import ActivityPage from "./pages/ActivityPage";
import ProfileEditPage from "./pages/ProfileEditPage";
import NotificationSettingsPage from "./pages/NotificationSettingsPage";
import SearchPage from "./pages/SearchPage";
import { RealtimeProvider } from "./lib/realtime";

const MapPage = lazy(() => import("./pages/MapPage"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const legal = (kind: "terms" | "privacy") => <Suspense fallback={<LoadingScreen />}><LegalPage kind={kind} /></Suspense>;

function LoadingScreen() {
  return <p className="page muted" role="status">불러오는 중…</p>;
}

export default function App() {
  return (
    <RealtimeProvider>
      <AppRoutes />
    </RealtimeProvider>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;

  if (!user)
    return (
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        {import.meta.env.DEV && <Route path="/signup" element={<AuthPage mode="signup" />} />}
        <Route path="/auth/kakao/callback" element={<KakaoCallbackPage />} />
        <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
        <Route path="/terms" element={<div className="app">{legal("terms")}</div>} />
        <Route path="/privacy" element={<div className="app">{legal("privacy")}</div>} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );

  if (!user.profileDone) return <SetHandlePage />;

  if (!user.coupleId)
    return (
      <Routes>
        <Route path="/connect" element={<ConnectPage />} />
        <Route path="*" element={<Navigate to="/connect" replace />} />
      </Routes>
    );

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<CalendarPage />} />
        <Route path="/feed" element={<FeedPage />} />
        <Route path="/upload" element={<UploadPage />} />
        <Route path="/posts/:id" element={<PostPage />} />
        <Route path="/me" element={<ProfilePage />} />
        <Route path="/activity" element={<ActivityPage />} />
        <Route path="/me/edit" element={<ProfileEditPage />} />
        <Route path="/settings/notifications" element={<NotificationSettingsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/terms" element={legal("terms")} />
        <Route path="/privacy" element={legal("privacy")} />
        <Route path="/map" element={<Suspense fallback={<LoadingScreen />}><MapPage /></Suspense>} />
      </Route>
      <Route path="/dm" element={<DmPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
