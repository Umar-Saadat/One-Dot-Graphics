import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, authToken, clearAuthToken } from '@/services/api';

const AuthContext = createContext(null);

function elevated(user) {
  return user?.role === 'admin' || user?.role === 'super_admin';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authToken()) {
      setLoading(false);
      return;
    }
    api.me()
      .then((response) => setUser(response.data.data))
      .catch(() => clearAuthToken())
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password, remember) {
    const response = await api.login({ email, password });
    clearAuthToken();
    const store = remember ? localStorage : sessionStorage;
    store.setItem('odg_token', response.data.data.token);
    setUser(response.data.data.user);
  }

  async function logout() {
    try { await api.logout(); } catch { /* session may already be expired */ }
    clearAuthToken();
    setUser(null);
  }

  const value = useMemo(() => ({
    user,
    loading,
    login,
    logout,
    elevated: elevated(user),
    seesFinance: Boolean(user && (elevated(user) || user.permissions?.includes('expenses.view') || user.permissions?.includes('payments.view'))),
    can: (code) => Boolean(user && (elevated(user) || user.permissions?.includes(code))),
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
