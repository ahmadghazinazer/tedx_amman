import { ADMIN_SESSION_EXPIRED } from '../utils/admin-fetch';
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

export interface AdminUser {
  id: string;
  username: string;
  role: string;
  totpEnabled?: boolean;
  pageAccess?: string[] | null;
}

export interface AdminAuthContextType {
  token: string | null;
  user: AdminUser | null;
  login: (token: string, user: AdminUser) => void;
  logout: () => void;
  updateUser?: (updatedFields: Partial<AdminUser>) => void;
  isAuthenticated: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

interface JwtPayload {
  exp?: number;
}

// Decode JWT payload without a library (Base64 decode)
const decodeJwtPayload = (token: string): JwtPayload | null => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
    );
    const payload: unknown = JSON.parse(jsonPayload);
    return typeof payload === 'object' && payload !== null ? payload as JwtPayload : null;
  } catch {
    return null;
  }
};

const readStoredUser = (): AdminUser | null => {
  try {
    const stored = sessionStorage.getItem('adminUser');
    const value = stored ? JSON.parse(stored) : null;
    return value && typeof value.id === 'string' && typeof value.username === 'string' && typeof value.role === 'string' ? value : null;
  } catch {
    return null;
  }
};

const readStoredToken = () => {
  try {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    return sessionStorage.getItem('adminToken');
  } catch { return null; }
};

export const AdminAuthProvider = ({ children }: { children: ReactNode }) => {
  // Remove legacy persistent credentials. Admin sessions now end when the tab closes.
  const [token, setToken] = useState<string | null>(readStoredToken);
  const [user, setUser] = useState<AdminUser | null>(readStoredUser);

  const logout = useCallback(() => {
    try { sessionStorage.removeItem('adminToken'); sessionStorage.removeItem('adminUser'); } catch { /* Clear in-memory state even when storage is unavailable. */ }
    setToken(null);
    setUser(null);
  }, []);

  const login = (newToken: string, newUser: AdminUser) => {
    try {
      sessionStorage.setItem('adminToken', newToken);
      sessionStorage.setItem('adminUser', JSON.stringify(newUser));
    } catch { /* Restricted browser storage still permits an in-memory session. */ }
    setToken(newToken);
    setUser(newUser);
  };

  const updateUser = useCallback((updatedFields: Partial<AdminUser>) => {
    setUser(prev => {
      if (!prev) return null;
      const next = { ...prev, ...updatedFields };
      try { sessionStorage.setItem('adminUser', JSON.stringify(next)); } catch { /* Preserve the in-memory session. */ }
      return next;
    });
  }, []);

  // JWT expiration check - runs on mount and every 60 seconds
  useEffect(() => {
    if (!token) return;

    const checkExpiry = () => {
      const payload = decodeJwtPayload(token);
      if (!payload || !payload.exp) {
        logout();
        return;
      }

      const now = Math.floor(Date.now() / 1000);
      const timeLeft = payload.exp - now;

      if (timeLeft <= 0) {
        // Token has expired
        logout();
        // Route guards return the administrator to login without a blocking alert.
      } else if (timeLeft <= 900) {
        // Less than 15 minutes remaining - warn user
        console.warn(`Admin session expiring in ${Math.floor(timeLeft / 60)} minutes.`);
      }
    };

    // Check immediately on mount
    checkExpiry();

    // Then check every 60 seconds
    const interval = setInterval(checkExpiry, 15_000);
    window.addEventListener('focus', checkExpiry);
    window.addEventListener(ADMIN_SESSION_EXPIRED, logout);
    return () => { clearInterval(interval); window.removeEventListener('focus', checkExpiry); window.removeEventListener(ADMIN_SESSION_EXPIRED, logout); };
  }, [token, logout]);

  return (
    <AdminAuthContext.Provider value={{ token, user, login, logout, updateUser, isAuthenticated: !!token && !!user }}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (context === undefined) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
};
