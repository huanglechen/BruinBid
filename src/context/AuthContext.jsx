import { createContext, useContext, useMemo, useState, useEffect } from "react";

const AuthContext = createContext(null);

const TOKEN_KEY = "bruinbid:token";
const USER_KEY = "bruinbid:user";
const ADMIN_COMPONENT_TOKEN_KEY = "bruinbid:adminComponentToken";
const DEFAULT_ADMIN_COMPONENT_TOKEN = process.env.REACT_APP_ADMIN_COMPONENT_TOKEN || "admin-dev-token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem(USER_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch (_) {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch (_) {
      return null;
    }
  });

  const [adminComponentToken, setAdminComponentToken] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_COMPONENT_TOKEN_KEY) || DEFAULT_ADMIN_COMPONENT_TOKEN;
    } catch (_) {
      return DEFAULT_ADMIN_COMPONENT_TOKEN;
    }
  });

  useEffect(() => {
    if (!user || !token) {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(ADMIN_COMPONENT_TOKEN_KEY);
      return;
    }
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    localStorage.setItem(TOKEN_KEY, token);
    if (adminComponentToken) {
      localStorage.setItem(ADMIN_COMPONENT_TOKEN_KEY, adminComponentToken);
    }
  }, [user, token, adminComponentToken]);

  const login = (tokenValue, userData, componentToken) => {
    setToken(tokenValue);
    setUser(userData);
    if (componentToken) {
      setAdminComponentToken(componentToken);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setAdminComponentToken(DEFAULT_ADMIN_COMPONENT_TOKEN);
  };

  const value = useMemo(
    () => ({
      user,
      token,
      adminComponentToken,
      setAdminComponentToken,
      login,
      logout,
      setUser,
    }),
    [user, token, adminComponentToken]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
