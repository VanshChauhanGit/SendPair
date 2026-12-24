import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    try {
      const data = await api.get('/api/auth/me');
      setUser(data.user);
      setWorkspace(data.workspace);
      return data;
    } catch {
      setUser(null);
      setWorkspace(null);
      setStoredToken(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const startGoogleAuth = async () => {
    const data = await api.get('/api/auth/google/start');
    window.location.href = data.url;
  };

  const completeGoogleAuth = useCallback(
    async (token) => {
      if (token) setStoredToken(token);
      setLoading(true);
      return loadSession();
    },
    [loadSession]
  );

  const logout = async () => {
    try {
      await api.post('/api/auth/logout', {});
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setWorkspace(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        setUser,
        setWorkspace,
        loading,
        startGoogleAuth,
        completeGoogleAuth,
        logout,
        refresh: loadSession,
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
