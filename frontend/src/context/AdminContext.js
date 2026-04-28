import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { adminVerifyToken } from '../services/api';

const AdminContext = createContext();

const TOKEN_KEY = 'faceattend_token';
const ADMIN_KEY = 'faceattend_admin_info';
const IDLE_TIMEOUT = 30 * 60 * 1000; // 30 min idle auto-logout

export function AdminProvider({ children }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminInfo, setAdminInfo] = useState(null);
  const [checking, setChecking] = useState(true);
  const [sessionTimer, setSessionTimer] = useState(0);
  const timerRef = useRef(null);
  const lastActivityRef = useRef(Date.now());

  const doLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_KEY);
    setIsAdmin(false);
    setAdminInfo(null);
    setSessionTimer(0);
  }, []);

  const login = useCallback((token, admin) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
    setIsAdmin(true);
    setAdminInfo(admin);
    lastActivityRef.current = Date.now();
  }, []);

  // Verify token on load
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setChecking(false);
      return;
    }
    adminVerifyToken()
      .then(() => {
        setIsAdmin(true);
        try {
          const info = JSON.parse(localStorage.getItem(ADMIN_KEY));
          setAdminInfo(info);
        } catch (e) {}
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(ADMIN_KEY);
      })
      .finally(() => setChecking(false));
  }, []);

  // Auto-logout on idle
  useEffect(() => {
    if (!isAdmin) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    lastActivityRef.current = Date.now();

    const resetActivity = () => {
      lastActivityRef.current = Date.now();
    };

    window.addEventListener('mousemove', resetActivity);
    window.addEventListener('keydown', resetActivity);
    window.addEventListener('click', resetActivity);

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = Math.max(0, Math.ceil((IDLE_TIMEOUT - elapsed) / 1000));
      setSessionTimer(remaining);

      if (elapsed >= IDLE_TIMEOUT) {
        doLogout();
      }
    }, 1000);

    return () => {
      clearInterval(timerRef.current);
      window.removeEventListener('mousemove', resetActivity);
      window.removeEventListener('keydown', resetActivity);
      window.removeEventListener('click', resetActivity);
    };
  }, [isAdmin, doLogout]);

  return (
    <AdminContext.Provider value={{ isAdmin, adminInfo, login, logout: doLogout, checking, sessionTimer }}>
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  return useContext(AdminContext);
}
