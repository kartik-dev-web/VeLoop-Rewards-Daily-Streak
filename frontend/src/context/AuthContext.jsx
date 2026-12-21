import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/authApi';
import { setUnauthorizedHandler, tokenStore } from '../services/api';

const AuthContext = createContext(null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await authApi.login(email, password);
    tokenStore.set(data.token);
    setUser(data.user);
  }, []);

  // Creating an account also logs the user in (the API returns a token).
  const register = useCallback(async (name, email, password) => {
    const data = await authApi.register(name, email, password);
    tokenStore.set(data.token);
    setUser(data.user);
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    const data = await authApi.google(credential);
    tokenStore.set(data.token);
    setUser(data.user);
  }, []);

  // Restore the session on refresh (the JWT is only an identity token, not a business value).
  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return undefined;
    let cancelled = false;

    (async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const d = await authApi.me();
          if (!cancelled) setUser(d.user);
          break;
        } catch (err) {
          if (err.response?.status === 401) {
            // The token really is invalid/expired: log out.
            if (!cancelled) logout();
            break;
          }
          // Server slow/unreachable (e.g. waking up): do NOT throw the saved login away.
          // Try once more; if it still fails the user lands on the login page with the token kept.
          if (attempt === 0) await sleep(2000);
        }
      }
      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [logout]);

  const value = useMemo(
    () => ({ user, loading, login, register, loginWithGoogle, logout }),
    [user, loading, login, register, loginWithGoogle, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
