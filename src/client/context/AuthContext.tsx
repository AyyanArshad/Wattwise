import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiGet, apiMutation, initializeCsrf } from '../services/api';
import type { LoginInput, RegisterInput } from '../../shared/validation';

export interface AuthUser {
  id: string;
  fullName: string;
  username: string;
  phoneNumber: string;
}

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';
interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  signIn(input: LoginInput): Promise<void>;
  signUp(input: RegisterInput): Promise<void>;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const refreshUser = useCallback(async () => {
    try {
      await initializeCsrf();
      const result = await apiGet<{ user: AuthUser }>('/auth/me');
      setUser(result.user);
      setStatus('authenticated');
    } catch (error) {
      setUser(null);
      setStatus('anonymous');
      if (error instanceof Error && !('status' in error && (error as { status?: number }).status === 401)) throw error;
    }
  }, []);

  useEffect(() => {
    void refreshUser().catch(() => setStatus('anonymous'));
  }, [refreshUser]);

  const signIn = useCallback(async (input: LoginInput) => {
    await initializeCsrf();
    const result = await apiMutation<{ user: AuthUser }>('post', '/auth/login', input);
    setUser(result.user);
    setStatus('authenticated');
  }, []);

  const signUp = useCallback(async (input: RegisterInput) => {
    await initializeCsrf();
    const result = await apiMutation<{ user: AuthUser }>('post', '/auth/register', input);
    setUser(result.user);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    await apiMutation<{ loggedOut: boolean }>('post', '/auth/logout');
    setUser(null);
    setStatus('anonymous');
    await initializeCsrf();
  }, []);

  const value = useMemo(() => ({ user, status, signIn, signUp, signOut, refreshUser }), [user, status, signIn, signUp, signOut, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
