import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle auth errors
api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth
export const auth = {
  register: (data: { email: string; password: string; name: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

// Trends
export const trends = {
  list: (params?: Record<string, string>) => api.get('/trends', { params }),
  emerging: () => api.get('/trends/emerging'),
  get: (id: string) => api.get(`/trends/${id}`),
  forecast: (id: string) => api.get(`/trends/${id}/forecast`),
  similar: (id: string) => api.get(`/trends/${id}/similar`),
  search: (query: string) => api.get(`/trends/search/${query}`),
};

// Profile
export const profile = {
  get: () => api.get('/profile'),
  update: (data: Record<string, unknown>) => api.post('/profile', data),
  updateBlacklist: (topics: string[]) =>
    api.patch('/profile/blacklist', { topics }),
  updatePreferences: (data: Record<string, unknown>) =>
    api.patch('/profile/preferences', data),
};

// Matches
export const matches = {
  list: (params?: Record<string, string>) => api.get('/matches', { params }),
  digest: () => api.get('/matches/digest'),
  refresh: () => api.post('/matches/refresh'),
  dismiss: (id: string, reason?: string) =>
    api.post(`/matches/${id}/dismiss`, { reason }),
  save: (id: string) => api.post(`/matches/${id}/save`),
};

// Ideas
export const ideas = {
  generate: (trendId: string, count?: number) =>
    api.post(`/ideas/generate/${trendId}`, { count }),
  forTrend: (trendId: string) => api.get(`/ideas/trend/${trendId}`),
  get: (id: string) => api.get(`/ideas/${id}`),
  save: (id: string, notes?: string) =>
    api.post(`/ideas/${id}/save`, { notes }),
  saved: () => api.get('/ideas/saved/list'),
  removeSaved: (id: string) => api.delete(`/ideas/saved/${id}`),
  toPlan: (id: string, data: Record<string, unknown>) =>
    api.post(`/ideas/${id}/plan`, data),
};

// Alerts
export const alerts = {
  list: () => api.get('/alerts'),
  get: (id: string) => api.get(`/alerts/${id}`),
  create: (data: Record<string, unknown>) => api.post('/alerts', data),
  update: (id: string, data: Record<string, unknown>) =>
    api.put(`/alerts/${id}`, data),
  delete: (id: string) => api.delete(`/alerts/${id}`),
  toggle: (id: string) => api.patch(`/alerts/${id}/toggle`),
  history: () => api.get('/alerts/history/list'),
};

// Plans
export const plans = {
  calendar: (start?: string, end?: string) =>
    api.get('/plans/calendar', { params: { start, end } }),
  list: (params?: Record<string, string>) => api.get('/plans', { params }),
  get: (id: string) => api.get(`/plans/${id}`),
  create: (data: Record<string, unknown>) => api.post('/plans', data),
  update: (id: string, data: Record<string, unknown>) =>
    api.put(`/plans/${id}`, data),
  delete: (id: string) => api.delete(`/plans/${id}`),
  recordPerformance: (id: string, data: Record<string, unknown>) =>
    api.post(`/plans/${id}/performance`, data),
};

// Analytics
export const analytics = {
  hitMiss: () => api.get('/analytics/hit-miss'),
  timing: () => api.get('/analytics/timing'),
  compare: () => api.get('/analytics/compare'),
  dashboard: () => api.get('/analytics/dashboard'),
  export: (params?: Record<string, string>) =>
    api.get('/analytics/export', { params }),
};

export default api;
