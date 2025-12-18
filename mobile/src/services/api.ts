import axios from 'axios';
import { storage } from '../utils/storage';

const API_URL = 'http://localhost:3001/api'; // Local dev server

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add auth token
api.interceptors.request.use(
  async (config) => {
    const token = await storage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = await storage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/auth/refresh`, {
            refreshToken,
          });

          const { accessToken, refreshToken: newRefreshToken } = response.data;

          await storage.setItem('accessToken', accessToken);
          await storage.setItem('refreshToken', newRefreshToken);

          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, logout user
        await storage.deleteItem('accessToken');
        await storage.deleteItem('refreshToken');
      }
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  signup: (data: { email: string; password: string; name?: string; language?: string }) =>
    api.post('/auth/signup', data),

  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),

  getMe: () => api.get('/auth/me'),

  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),
};

// Mood API
export const moodApi = {
  create: (data: { moodScore: number; note?: string; factors?: string[] }) =>
    api.post('/mood', data),

  getAll: (params?: { limit?: number; offset?: number; startDate?: string; endDate?: string }) =>
    api.get('/mood', { params }),

  getStats: (period?: 'week' | 'month' | 'year') =>
    api.get('/mood/stats', { params: { period } }),

  getInsights: () => api.get('/mood/insights'),

  delete: (id: string) => api.delete(`/mood/${id}`),
};

// Journal API
export const journalApi = {
  getPrompt: () => api.get('/journal/prompt'),

  create: (data: { content: string; title?: string; prompt?: string; moodId?: string }) =>
    api.post('/journal', data),

  getAll: (params?: { limit?: number; offset?: number; search?: string }) =>
    api.get('/journal', { params }),

  getOne: (id: string) => api.get(`/journal/${id}`),

  update: (id: string, data: { content?: string; title?: string }) =>
    api.put(`/journal/${id}`, data),

  delete: (id: string) => api.delete(`/journal/${id}`),
};

// Chat API
export const chatApi = {
  getSessions: () => api.get('/chat/sessions'),

  createSession: () => api.post('/chat/sessions'),

  getSession: (id: string) => api.get(`/chat/sessions/${id}`),

  sendMessage: (sessionId: string, message: string) =>
    api.post(`/chat/sessions/${sessionId}/messages`, { message }),

  deleteSession: (id: string) => api.delete(`/chat/sessions/${id}`),
};

// Exercises API
export const exercisesApi = {
  getAll: () => api.get('/exercises'),

  getOne: (id: string) => api.get(`/exercises/${id}`),

  complete: (id: string, durationSeconds?: number) =>
    api.post(`/exercises/${id}/complete`, { durationSeconds }),

  getStats: () => api.get('/exercises/user/stats'),
};

// User API
export const userApi = {
  getProfile: () => api.get('/user/profile'),

  updateProfile: (data: { name?: string; language?: string; notificationsEnabled?: boolean }) =>
    api.put('/user/profile', data),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put('/user/password', data),

  getUsage: () => api.get('/user/usage'),

  getStats: () => api.get('/user/stats'),

  deleteAccount: (password: string) =>
    api.delete('/user/account', { data: { password } }),
};

export default api;
