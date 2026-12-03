import { useState, useEffect, type ReactNode } from 'react';
import type { User } from '@/types/user';
import { getMe, logout as logoutApi } from '@/services/authService';
import { AuthContext } from '@/context/auth-context';
import axios from 'axios';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]       = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);

  // On mount, call /api/auth/me to restore session from the httpOnly cookie.
  // If the cookie is absent or expired the request returns 401 and we stay logged out.
  useEffect(() => {
    let active = true;
    getMe()
      .then(res => { if (active) setUser(res.data.data); })
      .catch(error => {
        if (!active) return;
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          setUser(null);
        } else {
          setSessionError(true);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const logout = async () => {
    await logoutApi().catch(() => null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, sessionError, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
