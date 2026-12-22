import axios from 'axios';

// Configurable backend API base URL (set VITE_API_URL in web/.env for staging/production)
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim();

/**
 * Explicit development-only demo mode flag.
 * Production builds ALWAYS run with DEMO_MODE = false and never display
 * shared demo login buttons or fabricated healthcare data.
 */
export const DEMO_MODE = Boolean(
  import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true'
);

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const getCookieValue = (name) => {
  if (typeof document === 'undefined' || !document.cookie) return '';
  const match = document.cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : '';
};

// Attach CSRF token on state-changing requests (cookie-based HttpOnly auth) + optional Bearer fallback
axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('medibook_jwt_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const method = String(config.method || 'get').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrfToken = getCookieValue('mediflow_csrf');
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }
  return config;
});

const formatWebApiError = (error, url) => {
  if (error.response) {
    return error;
  }
  if (error.code === 'ECONNABORTED') {
    return new Error(
      `Request timed out while contacting the MediFlow AI server (${url}). Please try again.`
    );
  }
  return new Error(
    `Unable to connect to the MediFlow AI backend at ${API_BASE_URL}. Please verify your network connection and that the server is running.`
  );
};

const apiRequest = async (method, url, data = null, params = null) => {
  try {
    const config = { method, url, data, params };
    const response = await axiosInstance(config);
    return response.data;
  } catch (error) {
    throw formatWebApiError(error, url);
  }
};

export const api = {
  auth: {
    login: (email, role, password) => {
      if (!email || !password) {
        return Promise.reject(new Error('Email address and password are required.'));
      }
      return apiRequest('post', '/auth/login', { email, role, password });
    },
    register: (userData) => apiRequest('post', '/auth/register', userData),
    logout: () => apiRequest('post', '/auth/logout'),
    me: () => apiRequest('get', '/auth/me'),
    forgotPassword: (email) => apiRequest('post', '/auth/forgot-password', { email }),
    resetPassword: (email, resetToken, newPassword) =>
      apiRequest('post', '/auth/reset-password', { email, resetToken, newPassword }),
    verifyEmail: (email, token) => apiRequest('post', '/auth/verify-email', { email, token }),
    changePassword: (currentPassword, newPassword) =>
      apiRequest('post', '/auth/change-password', { currentPassword, newPassword }),
    deleteAccount: (password) =>
      apiRequest('delete', '/auth/account', { password }),
  },
  doctors: {
    getAll: (params) =>
      apiRequest('get', '/doctors', null, typeof params === 'string' ? { department: params } : params),
    getById: (id) => apiRequest('get', `/doctors/${id}`),
    getAvailability: (id, date) =>
      apiRequest('get', `/doctors/${id}/availability`, null, date ? { date } : null),
    updateAvailability: (id, scheduleData) =>
      apiRequest('put', `/doctors/${id}/availability`, scheduleData),
    verify: (id, verificationStatus) =>
      apiRequest('patch', `/doctors/${id}/verify`, { verificationStatus }),
    getSpecializations: () => apiRequest('get', '/doctors/specializations'),
    createSpecialization: (data) => apiRequest('post', '/doctors/specializations', data),
    create: (docData) => apiRequest('post', '/doctors', docData),
    update: (id, docData) => apiRequest('put', `/doctors/${id}`, docData),
    delete: (id) => apiRequest('delete', `/doctors/${id}`),
  },
  specializations: {
    getAll: () => apiRequest('get', '/doctors/specializations'),
    create: (data) => apiRequest('post', '/doctors/specializations', data),
  },
  patients: {
    getAll: () => apiRequest('get', '/patients'),
    getById: (id) => apiRequest('get', `/patients/${id}`),
    update: (id, data) => apiRequest('put', `/patients/${id}`, data),
  },
  appointments: {
    getAll: (params) => apiRequest('get', '/appointments', null, params),
    getById: (id) => apiRequest('get', `/appointments/${id}`),
    getTelehealthSession: (id) => apiRequest('get', `/appointments/${id}/telehealth-session`),
    create: (appData) => apiRequest('post', '/appointments', appData),
    updateStatus: (id, status, doctorNotes) =>
      apiRequest('patch', `/appointments/${id}/status`, { status, doctorNotes }),
    reschedule: (id, date, timeSlot, reason) =>
      apiRequest('patch', `/appointments/${id}/reschedule`, { date, timeSlot, reason }),
    cancel: (id, reason) => apiRequest('patch', `/appointments/${id}/cancel`, { reason }),
    checkIn: (id) => apiRequest('patch', `/appointments/${id}/status`, { status: 'CHECKED_IN' }),
  },
  prescriptions: {
    getAll: (params) => apiRequest('get', '/prescriptions', null, params),
    create: (presData) => apiRequest('post', '/prescriptions', presData),
  },
  records: {
    getAll: (patientId) => apiRequest('get', `/records/${patientId}`),
    create: (recordData) => apiRequest('post', '/records', recordData),
    delete: (id) => apiRequest('delete', `/records/${id}`),
  },
  notifications: {
    getAll: (userId) => apiRequest('get', `/notifications/${userId}`),
    markOneAsRead: (id) => apiRequest('patch', `/notifications/${id}/read`),
    markAsRead: (userId) => apiRequest('put', `/notifications/${userId}/read`),
    delete: (id) => apiRequest('delete', `/notifications/${id}`),
  },
  receptionist: {
    getQueue: () => apiRequest('get', '/receptionist/queue'),
    checkIn: (id) => apiRequest('post', `/receptionist/check-in/${id}`),
    callIn: (id) => apiRequest('post', `/receptionist/call-in/${id}`),
    walkIn: (data) => apiRequest('post', '/receptionist/walk-in', data),
  },
  ai: {
    chat: (message, history, language = 'English') =>
      apiRequest('post', '/ai/chat', { message, history, language }),
    triage: (symptoms, patientAge, gender) =>
      apiRequest('post', '/ai/triage', { symptoms, patientAge, gender }),
    specialtyGuidance: (symptoms) => apiRequest('post', '/ai/specialty-guidance', { symptoms }),
    recommend: (preferences) => apiRequest('post', '/ai/recommend-doctors', preferences),
    forecast: (days = 7) => apiRequest('get', '/ai/appointment-forecast', null, { days }),
    getOllamaStatus: () => apiRequest('get', '/ai/ollama/status'),
  },
  analytics: {
    get: () => apiRequest('get', '/analytics/overview'),
    getOverview: () => apiRequest('get', '/analytics/overview'),
    getAuditLogs: (limit = 50) => apiRequest('get', '/analytics/audit-logs', null, { limit }),
    exportAppointmentsUrl: `${API_BASE_URL}/analytics/export/appointments`,
    downloadAppointmentsCsv: async () => {
      const response = await axiosInstance.get('/analytics/export/appointments', {
        responseType: 'blob',
      });
      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', 'mediflow_appointments_export.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    },
  },
};

export default api;
