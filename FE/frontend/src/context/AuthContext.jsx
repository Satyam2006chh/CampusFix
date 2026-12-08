import React, { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

export const ROLE_ROUTES = {
  admin: '/admin',
  dept_head: '/dept-head',
  student: '/student',
  employee: '/employee'
};

function readStoredSession() {
  const token = sessionStorage.getItem('cf_token');
  const userStr = sessionStorage.getItem('cf_user');
  const role = sessionStorage.getItem('cf_role');
  if (!token || !userStr) return { token: null, user: null, role: null };
  try {
    const user = JSON.parse(userStr);
    return { token, user, role: role || user?.role || null };
  } catch {
    return { token: null, user: null, role: null };
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readStoredSession());

  const saveSession = useCallback((token, user, role) => {
    const resolvedRole = role || user?.role;
    sessionStorage.setItem('cf_token', token);
    sessionStorage.setItem('cf_user', JSON.stringify(user));
    sessionStorage.setItem('cf_role', resolvedRole);
    setSession({ token, user, role: resolvedRole });
  }, []);

  const clearSession = useCallback(() => {
    sessionStorage.clear();
    setSession({ token: null, user: null, role: null });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token: session.token,
        currentUser: session.user,
        role: session.role,
        saveSession,
        clearSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
