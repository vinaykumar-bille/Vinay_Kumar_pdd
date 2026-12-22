import React, { createContext, useContext, useState, useEffect } from 'react';
import api, { DEMO_MODE } from '../utils/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Preserve authentication session across page refreshes and validate JWT against backend
  useEffect(() => {
    let active = true;
    const savedUser = localStorage.getItem('medibook_active_user');
    const token = localStorage.getItem('medibook_jwt_token');

    if (savedUser && token) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        api.auth
          .me()
          .then((freshUser) => {
            if (!active || !freshUser) return;
            setUser(freshUser);
            localStorage.setItem('medibook_active_user', JSON.stringify(freshUser));
          })
          .catch((err) => {
            if (!active) return;
            if (err?.response?.status === 401 || err?.response?.status === 403) {
              setUser(null);
              localStorage.removeItem('medibook_active_user');
              localStorage.removeItem('medibook_jwt_token');
            }
          });
      } catch {
        localStorage.removeItem('medibook_active_user');
        localStorage.removeItem('medibook_jwt_token');
      }
    } else if (savedUser && !token) {
      localStorage.removeItem('medibook_active_user');
    }
    setLoading(false);
    return () => {
      active = false;
    };
  }, []);

  const login = async (email, role, password) => {
    if (!email || !password) {
      const msg = 'Email address and password are required.';
      setError(msg);
      throw new Error(msg);
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.auth.login(email, role, password);
      if (!data?.token) {
        throw new Error('Authentication server did not return a valid session token.');
      }
      const userObj = data.user || data;
      setUser(userObj);
      localStorage.setItem('medibook_active_user', JSON.stringify(userObj));
      localStorage.setItem('medibook_jwt_token', data.token);
      setLoading(false);
      return userObj;
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to login.';
      setError(msg);
      setLoading(false);
      throw new Error(msg);
    }
  };

  const register = async (userData) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.auth.register(userData);
      const userObj = data.user || data;
      const normalizedRole = (userObj.role || '').toUpperCase();
      if (normalizedRole === 'PATIENT' && data.token) {
        setUser(userObj);
        localStorage.setItem('medibook_active_user', JSON.stringify(userObj));
        localStorage.setItem('medibook_jwt_token', data.token);
      }
      setLoading(false);
      return userObj;
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to register.';
      setError(msg);
      setLoading(false);
      throw new Error(msg);
    }
  };

  const logout = () => {
    api.auth.logout().catch(() => {
      // Clear local session regardless of network reachability
    });
    setUser(null);
    localStorage.removeItem('medibook_active_user');
    localStorage.removeItem('medibook_jwt_token');
  };

  const updateUser = (updatedData) => {
    const updated = { ...user, ...updatedData };
    setUser(updated);
    localStorage.setItem('medibook_active_user', JSON.stringify(updated));
  };

  const role = (user?.role || '').toUpperCase();

  const value = {
    user,
    loading,
    error,
    login,
    register,
    logout,
    updateUser,
    isDemoModeEnabled: DEMO_MODE,
    isAuthenticated: Boolean(user && localStorage.getItem('medibook_jwt_token')),
    role,
    isPatient: role === 'PATIENT',
    isDoctor: role === 'DOCTOR',
    isAdmin: role === 'ADMIN',
    isReceptionist: role === 'RECEPTIONIST',
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be called within an AuthProvider');
  }
  return context;
};

export default AuthContext;
