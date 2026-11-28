import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api.js';

const AuthContext = createContext(null);

// Only the fields the UI reads are cached in localStorage (name/email for
// display, credits as the Navbar fallback, isAdmin for the admin gate,
// twoFactorEnabled / isEmailVerified / pendingEmail for Settings and the
// dashboard). The full profile stays in memory only, refreshed from
// /auth/me on load.
const cacheableUser = (user) => {
  if (!user) return null;
  const { name, email, credits, isAdmin, twoFactorEnabled, isEmailVerified, pendingEmail } = user;
  return { name, email, credits, isAdmin, twoFactorEnabled, isEmailVerified, pendingEmail };
};

// Guarded: a storage throw (private mode / full storage) must never break
// sign-in state or fall into a .catch that wipes a valid session.
const saveUser = (user) => {
  try {
    if (user) localStorage.setItem('user', JSON.stringify(cacheableUser(user)));
    else localStorage.removeItem('user');
  } catch {
    // Storage unavailable — the in-memory session still works.
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')) || null; } catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/me')
      .then((res) => {
        setUser(res.data);
        saveUser(res.data);
      })
      .catch(() => {
        saveUser(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  // Returns the response data as-is: the caller (Login) decides what to
  // do with it — a plain sign-in returns { user }, a two-step sign-in
  // returns { requires2FA, email } and no session is created yet.
  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  };

  // Second step of sign-in: verifies the 6-digit code and, on success,
  // signs the user in exactly as login() used to.
  const verifyTwoFactor = async (email, code) => {
    const { data } = await api.post('/auth/2fa/verify', { email, code });
    saveUser(data.user);
    setUser(data.user);
    return data;
  };

  // Turns two-step verification on or off for the signed-in user.
  const toggleTwoFactor = async (enabled) => {
    const { data } = await api.post('/auth/2fa/toggle', { enabled });
    return data;
  };

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    saveUser(data.user);
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    try { await api.post('/auth/logout'); } catch {}
    saveUser(null);
    setUser(null);
  };

  // setUser exposed to consumers persists to localStorage, so a verified
  // user (VerifyEmail) or any other setUser caller survives a reload.
  // Internal calls below use the raw setter + their own storage writes.
  // useCallback: a fresh function every render re-ran VerifyEmail's effect
  // (it lists setUser as a dep), firing the verify GET twice — the second
  // call 400s and overwrote the success screen with failure.
  const persistUser = useCallback((next) => {
    saveUser(next);
    setUser(next);
  }, []);

  return <AuthContext.Provider value={{ user, setUser: persistUser, loading, login, register, logout, verifyTwoFactor, toggleTwoFactor }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
