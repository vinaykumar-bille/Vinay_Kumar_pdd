import axios, { AxiosError } from 'axios';
import { Doctor, Appointment, Prescription, MedicalRecord, Notification } from '../types';

declare const __DEV__: boolean | undefined;
declare const process: {
  env?: {
    EXPO_PUBLIC_API_URL?: string;
    EXPO_PUBLIC_DEMO_MODE?: string;
  };
};

const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__ === true;

/**
 * Explicit development-only demo mode flag.
 * Production builds ALWAYS run with DEMO_MODE = false and never return
 * fabricated doctors, appointments, prescriptions, or auth sessions.
 */
export const DEMO_MODE =
  isDevRuntime &&
  typeof process !== 'undefined' &&
  process.env?.EXPO_PUBLIC_DEMO_MODE === 'true';

/**
 * Configurable backend API URL via EXPO_PUBLIC_API_URL.
 * For physical devices, set EXPO_PUBLIC_API_URL=http://<LAN-IP>:5000/api in mobile/.env.
 * Production builds should always supply an HTTPS backend URL.
 */
const configuredUrl =
  typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_API_URL?.trim() : undefined;

export const API_BASE_URL = configuredUrl || 'http://localhost:5000/api';

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

let activeAuthToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  activeAuthToken = token;
};

axiosClient.interceptors.request.use((config) => {
  if (activeAuthToken) {
    config.headers.Authorization = `Bearer ${activeAuthToken}`;
  }
  return config;
});

const formatApiError = (error: unknown, fallbackMessage: string): Error => {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ error?: string; message?: string }>;
    if (axiosErr.response) {
      const serverMsg =
        axiosErr.response.data?.error ||
        axiosErr.response.data?.message ||
        `Request failed with status ${axiosErr.response.status}.`;
      return new Error(serverMsg);
    }
    if (axiosErr.code === 'ECONNABORTED') {
      return new Error(
        'Request timed out while contacting the MediFlow AI server. Please try again.'
      );
    }
    return new Error(
      `Unable to reach the MediFlow AI server at ${API_BASE_URL}. Please check your network connection and verify the backend is running.`
    );
  }
  if (error instanceof Error) {
    return error;
  }
  return new Error(fallbackMessage);
};

export const mobileApi = {
  auth: {
    login: async (email: string, role?: string, password?: string) => {
      if (!email || !password) {
        throw new Error('Email address and password are required.');
      }
      try {
        const res = await axiosClient.post('/auth/login', { email, role, password });
        if (!res.data?.token) {
          throw new Error('Authentication server did not return a valid session token.');
        }
        setAuthToken(res.data.token);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Authentication failed. Please verify your credentials.');
      }
    },
    register: async (userData: any) => {
      try {
        const res = await axiosClient.post('/auth/register', userData);
        if (res.data?.token) {
          setAuthToken(res.data.token);
        }
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Registration failed. Please check your details.');
      }
    },
    me: async () => {
      try {
        const res = await axiosClient.get('/auth/me');
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to verify session.');
      }
    },
    logout: async () => {
      try {
        await axiosClient.post('/auth/logout');
      } catch {
        // Clear local session regardless of network reachability
      } finally {
        setAuthToken(null);
      }
    }
  },

  doctors: {
    getAll: async (department?: string): Promise<Doctor[]> => {
      try {
        const res = await axiosClient.get('/doctors', {
          params: department && department !== 'All' ? { department } : undefined
        });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to load doctors from the server.');
      }
    },
    getById: async (id: string): Promise<Doctor> => {
      try {
        const res = await axiosClient.get(`/doctors/${id}`);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to load doctor profile from the server.');
      }
    },
    getAvailability: async (id: string, date: string) => {
      try {
        const res = await axiosClient.get(`/doctors/${id}/availability`, { params: { date } });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to fetch real-time doctor availability.');
      }
    }
  },

  appointments: {
    getAll: async (patientId?: string): Promise<Appointment[]> => {
      try {
        const res = await axiosClient.get('/appointments', {
          params: patientId ? { patientId } : undefined
        });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to load appointments from the server.');
      }
    },
    create: async (data: any): Promise<Appointment> => {
      try {
        const res = await axiosClient.post('/appointments', data);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Appointment booking failed on the server.');
      }
    },
    reschedule: async (
      id: string,
      newDate: string,
      newSlot: string,
      reason: string
    ): Promise<Appointment> => {
      try {
        const res = await axiosClient.patch(`/appointments/${id}/reschedule`, {
          date: newDate,
          timeSlot: newSlot,
          reason
        });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Failed to reschedule appointment on the server.');
      }
    },
    cancel: async (id: string, reason: string): Promise<Appointment> => {
      try {
        const res = await axiosClient.patch(`/appointments/${id}/cancel`, { reason });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Failed to cancel appointment on the server.');
      }
    }
  },

  prescriptions: {
    getAll: async (patientId?: string): Promise<Prescription[]> => {
      try {
        const res = await axiosClient.get('/prescriptions', {
          params: patientId ? { patientId } : undefined
        });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to load prescriptions from the server.');
      }
    }
  },

  records: {
    getAll: async (patientId: string): Promise<MedicalRecord[]> => {
      try {
        const res = await axiosClient.get(`/records/${patientId}`);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to load medical records from the server.');
      }
    }
  },

  notifications: {
    getAll: async (userId: string): Promise<Notification[]> => {
      try {
        const res = await axiosClient.get(`/notifications/${userId}`);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to load notifications from the server.');
      }
    },
    markOneAsRead: async (id: string) => {
      try {
        const res = await axiosClient.patch(`/notifications/${id}/read`);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to mark notification as read.');
      }
    },
    markAsRead: async (userId: string) => {
      try {
        const res = await axiosClient.put(`/notifications/${userId}/read`);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to update notifications.');
      }
    },
    deleteNotification: async (id: string) => {
      try {
        const res = await axiosClient.delete(`/notifications/${id}`);
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to delete notification.');
      }
    },
    registerDeviceToken: async (token: string, platform: string = 'android') => {
      try {
        const res = await axiosClient.post('/notifications/device-token', { token, platform });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to register push notification token.');
      }
    },
    unregisterDeviceToken: async (token: string) => {
      try {
        const res = await axiosClient.delete('/notifications/device-token', { data: { token } });
        return res.data;
      } catch (e) {
        throw formatApiError(e, 'Unable to remove push notification token.');
      }
    }
  },

  ai: {
    chat: async (
      message: string,
      history?: Array<{ role: string; content: string }>,
      language: string = 'English'
    ) => {
      try {
        const res = await axiosClient.post('/ai/chat', { message, history, language });
        return res.data;
      } catch (e) {
        throw formatApiError(
          e,
          'AI Healthcare Assistant is temporarily unavailable. If you have urgent symptoms, contact local emergency services (108 / 112).'
        );
      }
    },

    triage: async (symptoms: string) => {
      try {
        const res = await axiosClient.post('/ai/triage', { symptoms });
        return res.data;
      } catch (e) {
        throw formatApiError(
          e,
          'Symptom triage service is temporarily unavailable. Please browse departments or contact emergency services (108 / 112) for urgent symptoms.'
        );
      }
    }
  }
};

export default mobileApi;
