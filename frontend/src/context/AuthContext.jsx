import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setUnauthorizedHandler } from '../lib/api';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rg_user')); } catch { return null; }
  });

  const save = (d) => {
    localStorage.setItem('rg_token', d.token);
    localStorage.setItem('rg_refresh', d.refreshToken);
    const u = { id: d.id, name: d.name, email: d.email, role: d.role };
    localStorage.setItem('rg_user', JSON.stringify(u));
    setUser(u);
    return u;
  };

  const logout = useCallback(() => {
    ['rg_token', 'rg_refresh', 'rg_user'].forEach((k) => localStorage.removeItem(k));
    setUser(null);
  }, []);

  useEffect(() => { setUnauthorizedHandler(logout); }, [logout]);

  const login = async (email, password) => save((await api.post('/auth/login', { email, password })).data);
  const register = async (name, email, password) =>
    save((await api.post('/auth/register', { name, email, password })).data);

  const isStaff = !!user && (user.role === 'OPERATOR' || user.role === 'ADMIN');

  return <AuthCtx.Provider value={{ user, login, register, logout, isStaff }}>{children}</AuthCtx.Provider>;
}
