"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import LoginPopup from "./LoginPopup";
import SignupPopup from "./SignupPopup";
import { startPageLoader, withLoader } from "@/components/common/SearchLoader";

const AuthContext = createContext({ user: null, ready: false, social: { google: false }, loginOpen: false, openLogin: () => {}, logout: () => {} });
export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, ready: false, social: { google: false } });
  const [popupOpen, setPopupOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await response.json();
      setState({ user: data.user ?? null, ready: true, social: data.social ?? { google: false } });
      return data.user ?? null;
    } catch {
      setState((current) => ({ ...current, ready: true }));
      return null;
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [refresh]);

  const logout = useCallback(async () => {
    const response = await withLoader(fetch("/api/auth/logout", { method: "POST" })).catch(() => null);
    if (response?.ok) {
      startPageLoader();
      window.location.assign("/");
    } else window.alert("Logout failed. Please try again.");
  }, []);

  const value = useMemo(
    () => ({ ...state, refresh, logout, loginOpen: popupOpen, openLogin: () => setPopupOpen(true) }),
    [state, popupOpen, refresh, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {popupOpen && !state.user && <LoginPopup onClose={() => setPopupOpen(false)} />}
      {/* signed up with Google: name and mobile number are asked for until they are saved */}
      {state.user?.needsProfile && <SignupPopup />}
    </AuthContext.Provider>
  );
}
