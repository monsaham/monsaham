import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccessToken, setAccessToken, setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const navigate = useNavigate();
  // Token JWT boleh di-hydrate dari sessionStorage. tier tidak disimpan di client;
  // hak akses selalu dari GET /api/me.
  const [token, setToken] = useState(() => getAccessToken());
  const [user, setUser] = useState(null);

  const login = useCallback((accessToken, nextUser) => {
    setAccessToken(accessToken);
    setToken(accessToken);
    setUser(nextUser || null);
  }, []);

  const logout = useCallback(() => {
    setAccessToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
      navigate('/login', { replace: true });
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [logout, navigate]);

  const value = useMemo(() => ({
    token,
    user,
    login,
    logout,
    isAuthenticated: Boolean(token),
  }), [token, user, login, logout]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider');
  }
  return context;
}

export { AuthProvider, useAuth };
