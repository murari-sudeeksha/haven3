import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { authApi, type LoginInput, type RegisterInput } from '@/api/auth.api';
import {
  getStoredAccessToken,
  registerSessionExpiredHandler,
  setStoredAccessToken
} from '@/api/client';
import type { User } from '@/types';

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const queryClient = useQueryClient();

  const clearSession = useCallback(
    (showToast = false) => {
      setStoredAccessToken(null);
      setUser(null);
      queryClient.clear();
      if (showToast) {
        toast.info('Your session has expired. Please sign in again.');
      }
    },
    [queryClient]
  );

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      clearSession(true);
    });
  }, [clearSession]);

  const bootstrapSession = useCallback(async () => {
    const token = getStoredAccessToken();
    try {
      if (token) {
        const currentUser = await authApi.me();
        setUser(currentUser);
      } else {
        // Attempt silent refresh from httpOnly cookie if present
        const refreshed = await authApi.refresh();
        setUser(refreshed.user);
      }
    } catch {
      setStoredAccessToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  const login = useCallback(async (input: LoginInput): Promise<User> => {
    const payload = await authApi.login(input);
    setUser(payload.user);
    return payload.user;
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<User> => {
    const payload = await authApi.register(input);
    setUser(payload.user);
    return payload.user;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    clearSession(false);
    toast.success('Signed out successfully');
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    const currentUser = await authApi.me();
    setUser(currentUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
        refreshUser,
        setUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
