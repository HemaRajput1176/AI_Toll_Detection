import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import { getAccessToken, setAuthTokens } from "../services/authToken";

export type AuthUser = {
  username: string;
  email?: string;
  role?: string;
  is_super_admin?: boolean;
  two_factor_enabled?: boolean;
};

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  status: "loading" | "authenticated" | "unauthenticated";
  login: (args: { username: string; password: string; device_id?: string; device_name?: string }) => Promise<void>;

  logout: () => void;
  refreshMe: () => Promise<void>;
};



const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(getAccessToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<"loading" | "authenticated" | "unauthenticated">(
    token ? "loading" : "unauthenticated"
  );

  const refreshMe = async () => {
    const t = getAccessToken();
    setToken(t);
    if (!t) {
      setUser(null);
      setStatus("unauthenticated");
      return;
    }

    try {
      const res = await api.get<AuthUser>("/api/auth/me");
      setUser(res.data);
      setStatus("authenticated");
    } catch {
      setUser(null);
      setStatus("unauthenticated");
    }
  };

  useEffect(() => {
    // On first load try to hydrate user from existing token.
    // (api interceptor will attach Authorization header automatically.)
    if (!token) {
      setStatus("unauthenticated");
      return;
    }

    refreshMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async ({ username, password, device_id, device_name }: { username: string; password: string; device_id?: string; device_name?: string }) => {
    // Backend uses OAuth2PasswordRequestForm which requires application/x-www-form-urlencoded
    const formBody = new URLSearchParams();
    formBody.append("username", username);
    formBody.append("password", password);
    if (device_id) formBody.append("device_id", device_id);
    if (device_name) formBody.append("device_name", device_name);

    const res = await api.post<{ access_token?: string; refresh_token?: string; requires_otp?: boolean; requires_email_verification?: boolean }>(
      "/api/auth/login",
      formBody,
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } },
    );
    if (res.data.access_token) {
      setAuthTokens(res.data.access_token, res.data.refresh_token);
      setToken(res.data.access_token);
      await refreshMe();
    }
    return;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    setStatus("unauthenticated");
    try {
      window.localStorage.removeItem("access_token");
      window.localStorage.removeItem("token");
      window.localStorage.removeItem("jwt");
      window.localStorage.removeItem("refresh_token");
      window.sessionStorage.removeItem("access_token");
    } catch {
      // ignore
    }
  };

  const value: AuthContextValue = useMemo(
    () => ({ user, token, status, login, logout, refreshMe }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, token, status]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

