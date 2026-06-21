'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { ApiClientError, apiFetch } from '@/lib/api-client';
import type { SessionUser } from '@/lib/types';

interface AuthValue {
  user: SessionUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

async function fetchMe(): Promise<SessionUser | null> {
  try {
    return await apiFetch<SessionUser>('/auth/me');
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) return null;
    throw err;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: fetchMe,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const loginMut = useMutation({
    mutationFn: (vars: { email: string; password: string }) =>
      apiFetch<{ user: { email: string; role: SessionUser['role'] } }>(
        '/auth/login',
        { method: 'POST', body: JSON.stringify(vars) },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  });

  const logoutMut = useMutation({
    mutationFn: () =>
      apiFetch<{ ok: true }>('/auth/logout', { method: 'POST' }),
    onSuccess: () => {
      qc.setQueryData(['me'], null);
      qc.removeQueries({ queryKey: ['patients'] });
    },
  });

  const value: AuthValue = {
    user: data ?? null,
    isLoading,
    login: async (email, password) => {
      await loginMut.mutateAsync({ email, password });
    },
    logout: async () => {
      await logoutMut.mutateAsync();
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
