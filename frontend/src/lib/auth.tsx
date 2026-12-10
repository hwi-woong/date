import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, LOGOUT_EVENT, tokenStore, type AuthResponse, type User } from "./api";

type AuthState = {
  user: User | null;
  loading: boolean;
  login: (handle: string, password: string) => Promise<void>;
  signup: (handle: string, password: string, nickname: string) => Promise<void>;
  loginWithKakao: (code: string) => Promise<void>;
  loginWithGoogle: (code: string) => Promise<void>;
  setUser: (u: User) => void;
  logout: () => void;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // 저장된 토큰이 있으면 자동 로그인 (액세스 토큰이 만료됐으면 리프레시 토큰으로 갱신)
  const refresh = useCallback(async () => {
    if (!tokenStore.refresh()) return setUser(null);
    try {
      setUser(await api.get<User>("/auth/me"));
    } catch {
      if (!tokenStore.refresh()) setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
    const onLogout = () => setUser(null);
    window.addEventListener(LOGOUT_EVENT, onLogout);
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout);
  }, [refresh]);

  const handleAuth = (r: AuthResponse) => {
    tokenStore.set(r);
    setUser(r.user);
  };

  const value: AuthState = {
    user,
    loading,
    refresh,
    setUser,
    login: async (handle, password) => handleAuth(await api.post("/auth/login", { handle, password })),
    signup: async (handle, password, nickname) =>
      handleAuth(await api.post("/auth/signup", { handle, password, nickname })),
    loginWithKakao: async (code) => handleAuth(await api.post("/auth/kakao", { code })),
    loginWithGoogle: async (code) => handleAuth(await api.post("/auth/google", { code })),
    logout: () => {
      const refreshToken = tokenStore.refresh();
      if (refreshToken) api.post("/auth/logout", { refreshToken }).catch(() => {});
      tokenStore.clear();
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
