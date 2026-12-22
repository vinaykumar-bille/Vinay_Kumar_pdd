import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Role } from '../types';
import mobileApi, { DEMO_MODE, setAuthToken } from '../services/api';
import { saveSession, loadSession, clearSession } from '../utils/secureStorage';
import { registerForPushNotificationsAsync, unregisterPushNotificationsAsync } from '../utils/pushNotifications';

interface AuthContextType {
  user: User | null;
  role: Role;
  token: string | null;
  loading: boolean;
  isDemoModeEnabled: boolean;
  login: (email: string, role?: string, password?: string) => Promise<User>;
  register: (userData: any) => Promise<User>;
  logout: () => void;
  demoLogin: (role: Role) => Promise<void>;
  updateUser: (data: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Restore encrypted session from device SecureStore and validate with backend
  useEffect(() => {
    let mounted = true;
    (async () => {
      const stored = await loadSession();
      if (!mounted) return;
      if (stored.token && stored.userJson) {
        try {
          const parsedUser: User = JSON.parse(stored.userJson);
          setAuthToken(stored.token);
          setToken(stored.token);
          setUser(parsedUser);
          try {
            const freshUser = await mobileApi.auth.me();
            if (mounted && freshUser?.id) {
              setUser(freshUser);
              await saveSession(stored.token, JSON.stringify(freshUser));
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message.toLowerCase() : '';
            if (mounted && (msg.includes('expired') || msg.includes('invalid') || msg.includes('no longer exists'))) {
              setUser(null);
              setToken(null);
              setAuthToken(null);
              await clearSession();
            }
          }
        } catch {
          await clearSession();
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (email: string, selectedRole?: string, password?: string) => {
    if (!email || !password) {
      throw new Error('Please enter both your email address and password.');
    }
    setLoading(true);
    try {
      const data = await mobileApi.auth.login(email, selectedRole, password);
      if (!data?.token) {
        throw new Error('Authentication server did not issue a valid session token.');
      }
      const userObj: User = data.user || data;
      setUser(userObj);
      setToken(data.token);
      setAuthToken(data.token);
      await saveSession(data.token, JSON.stringify(userObj));
      registerForPushNotificationsAsync().catch(() => {});
      return userObj;
    } finally {
      setLoading(false);
    }
  };

  const register = async (userData: any) => {
    setLoading(true);
    try {
      const data = await mobileApi.auth.register(userData);
      const userObj: User = data.user || data;
      setUser(userObj);
      if (data.token) {
        setToken(data.token);
        setAuthToken(data.token);
        await saveSession(data.token, JSON.stringify(userObj));
      }
      return userObj;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    unregisterPushNotificationsAsync().catch(() => {});
    setUser(null);
    setToken(null);
    setAuthToken(null);
    clearSession().catch(() => {});
    mobileApi.auth.logout().catch(() => {});
  };

  const demoLogin = async (targetRole: Role) => {
    if (!DEMO_MODE) {
      throw new Error(
        'Demo accounts are disabled outside explicit development demo mode.'
      );
    }
    const demoCredentials: Record<Role, { email: string; role: string }> = {
      PATIENT: { email: 'vinay@gmail.com', role: 'patient' },
      DOCTOR: { email: 'amit.verma@medibook.ai', role: 'doctor' },
      RECEPTIONIST: { email: 'receptionist@medibook.ai', role: 'receptionist' },
      ADMIN: { email: 'admin@gmail.com', role: 'admin' }
    };
    const creds = demoCredentials[targetRole];
    await login(creds.email, creds.role, 'Password@123');
  };

  const updateUser = (data: Partial<User>) => {
    if (user) {
      const updated = { ...user, ...data };
      setUser(updated);
      if (token) {
        saveSession(token, JSON.stringify(updated)).catch(() => {});
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || 'PATIENT',
        token,
        loading,
        isDemoModeEnabled: DEMO_MODE,
        login,
        register,
        logout,
        demoLogin,
        updateUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};

export default AuthContext;
