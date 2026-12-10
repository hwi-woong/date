import { useCallback, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import Layout from "./components/Layout";
import Splash from "./components/Splash";
import AuthPage from "./pages/AuthPage";
import KakaoCallbackPage from "./pages/KakaoCallbackPage";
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
import MapPage from "./pages/MapPage";
import { RealtimeProvider } from "./lib/realtime";

export default function App() {
  const [splash, setSplash] = useState(true);
  const hideSplash = useCallback(() => setSplash(false), []);
  return (
    <>
      <RealtimeProvider>
        <AppRoutes />
      </RealtimeProvider>
      {splash && <Splash onDone={hideSplash} />}
    </>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return null;

  if (!user)
    return (
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        {import.meta.env.DEV && <Route path="/signup" element={<AuthPage mode="signup" />} />}
        <Route path="/auth/kakao/callback" element={<KakaoCallbackPage />} />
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
        <Route path="/map" element={<MapPage />} />
      </Route>
      <Route path="/dm" element={<DmPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
