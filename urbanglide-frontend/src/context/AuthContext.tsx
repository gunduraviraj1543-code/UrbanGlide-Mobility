import { useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { User } from '@/types';
import { AuthContext } from '@/context/auth-context';
import { saveToken, getToken, saveUser, getUser, clearSession } from '@/utils/auth';

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(getToken());
  const [user, setUser] = useState<User | null>(getUser<User>());

  const isAuthenticated = !!token;

  const login = useCallback((newToken: string, newUser: User) => {
    saveToken(newToken);
    saveUser(newUser);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    clearSession();
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
