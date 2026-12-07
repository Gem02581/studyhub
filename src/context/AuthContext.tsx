import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import type { User, AuthState } from "../lib/types";
import { api } from "../lib/api";

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (email: string, password: string, display_name: string, class_code: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<{ success: boolean; error?: string }>;
  requestAccountDeletion: (action: "request" | "cancel" | "status") => Promise<{ success: boolean; error?: string; data?: unknown }>;
  exportData: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    isLoading: true,
  });

  const refreshUser = useCallback(async () => {
    const session = localStorage.getItem("studyhub_session");
    if (!session) {
      setState({ user: null, session: null, isLoading: false });
      return;
    }

    try {
      const response = await api.auth.me();
      if (response.ok && response.data) {
        setState({ user: response.data, session, isLoading: false });
      } else {
        localStorage.removeItem("studyhub_session");
        setState({ user: null, session: null, isLoading: false });
      }
    } catch {
      localStorage.removeItem("studyhub_session");
      setState({ user: null, session: null, isLoading: false });
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    setState((prev) => ({ ...prev, isLoading: true }));
    const response = await api.auth.login(email, password);
    if (response.ok && response.data) {
      localStorage.setItem("studyhub_session", response.data.session);
      setState({ user: response.data.user, session: response.data.session, isLoading: false });
      return { success: true };
    }
    setState((prev) => ({ ...prev, isLoading: false }));
    return { success: false, error: response.error || "Přihlášení selhalo" };
  };

  const register = async (email: string, password: string, display_name: string, class_code: string) => {
    setState((prev) => ({ ...prev, isLoading: true }));
    const response = await api.auth.register(email, password, display_name, class_code);
    if (response.ok && response.data) {
      localStorage.setItem("studyhub_session", response.data.session);
      setState({ user: response.data.user, session: response.data.session, isLoading: false });
      return { success: true };
    }
    setState((prev) => ({ ...prev, isLoading: false }));
    return { success: false, error: response.error || "Registrace selhala" };
  };

  const logout = async () => {
    await api.auth.logout();
    localStorage.removeItem("studyhub_session");
    setState({ user: null, session: null, isLoading: false });
  };

  const updateProfile = async (data: Partial<User>) => {
    const response = await api.auth.updateProfile(data);
    if (response.ok && response.data) {
      setState((prev) => ({ ...prev, user: response.data! }));
      return { success: true };
    }
    return { success: false, error: response.error || "Aktualizace profilu selhala" };
  };

  const requestAccountDeletion = async (action: "request" | "cancel" | "status") => {
    const response = await api.auth.deleteAccount(action);
    if (response.ok) {
      if (action === "request" && response.data) {
        return { success: true, data: response.data };
      }
      if (action === "cancel") {
        await refreshUser();
      }
      return { success: true, data: response.data };
    }
    return { success: false, error: response.error || "Operace selhala" };
  };

  const exportData = async () => {
    const response = await api.auth.exportData();
    if (response.ok && response.data) {
      const blob = response.data as Blob;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `studyhub-export-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout, updateProfile, requestAccountDeletion, exportData, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}