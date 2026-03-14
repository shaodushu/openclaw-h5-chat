/**
 * Authentication Store
 * Zustand store for managing auth state
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthState, User } from "@/types";

interface AuthStore extends AuthState {
  // Actions
  login: (token: string, user: User, sessionKey: string) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      // Initial state
      isAuthenticated: false,
      user: null,
      token: null,
      sessionKey: null,
      isLoading: false,
      error: null,
      
      // Actions
      login: (token: string, user: User, sessionKey: string) => {
        set({
          isAuthenticated: true,
          user,
          token,
          sessionKey,
          isLoading: false,
          error: null,
        });
      },
      
      logout: () => {
        set({
          isAuthenticated: false,
          user: null,
          token: null,
          sessionKey: null,
          isLoading: false,
          error: null,
        });
      },
      
      setLoading: (loading: boolean) => {
        set({ isLoading: loading });
      },
      
      setError: (error: string | null) => {
        set({ error, isLoading: false });
      },
      
      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
        token: state.token,
        sessionKey: state.sessionKey,
      }),
    }
  )
);
