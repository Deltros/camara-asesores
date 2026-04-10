import React, { createContext, useContext, useState, useEffect } from "react";
import { setAdminCredentials, clearAdminCredentials } from "../api/client";
import client from "../api/client";

interface AuthContextType {
  isAuthenticated: boolean;
  login: (user: string, pass: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Restore session on mount
  useEffect(() => {
    const stored = sessionStorage.getItem("adminAuth");
    if (stored) {
      try {
        const decoded = atob(stored);
        const idx = decoded.indexOf(":");
        const user = decoded.substring(0, idx);
        const pass = decoded.substring(idx + 1);
        setAdminCredentials(user, pass);
        setIsAuthenticated(true);
      } catch {
        sessionStorage.removeItem("adminAuth");
      }
    }
  }, []);

  const login = async (user: string, pass: string): Promise<boolean> => {
    setAdminCredentials(user, pass);
    try {
      await client.get("/api/admin/stats");
      sessionStorage.setItem("adminAuth", btoa(`${user}:${pass}`));
      setIsAuthenticated(true);
      return true;
    } catch {
      clearAdminCredentials();
      return false;
    }
  };

  const logout = () => {
    clearAdminCredentials();
    sessionStorage.removeItem("adminAuth");
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
