import axios from 'axios';

const API_BASE = 'http://localhost:8080/api';

// Auto-attach JWT token to every request
const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ─── AUTH ───────────────────────────────────
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
};

// ─── PROPERTIES ─────────────────────────────
export const propertyAPI = {
  search: (city, area) => api.get('/properties/search', { params: { city, area } }),
  getById: (id) => api.get(`/properties/${id}`),
  create: (data) => api.post('/properties/create', data),
  myProperties: () => api.get('/properties/my-properties'),
  pending: () => api.get('/properties/pending'),
  updateStatus: (id, status) => api.patch(`/properties/${id}/status`, null, { params: { status } }),
};

// ─── BOOKINGS ───────────────────────────────
export const bookingAPI = {
  holdBed: (bedId) => api.post(`/bookings/hold/${bedId}`),
  confirm: (bookingId) => api.post(`/bookings/${bookingId}/confirm`),
  moveIn: (bookingId) => api.post(`/bookings/${bookingId}/move-in`),
  myBookings: () => api.get('/bookings/my'),
  allBookings: () => api.get('/bookings/all'),
};

// ─── MAINTENANCE ────────────────────────────
export const maintenanceAPI = {
  create: (data) => api.post('/maintenance/create', data),
  myTickets: () => api.get('/maintenance/my'),
  propertyTickets: (propertyId) => api.get(`/maintenance/property/${propertyId}`),
  assign: (ticketId, agentId) => api.patch(`/maintenance/${ticketId}/assign/${agentId}`),
  resolve: (ticketId, notes) => api.patch(`/maintenance/${ticketId}/resolve`, null, { params: { resolutionNotes: notes } }),
  all: () => api.get('/maintenance/all'),
};

// ─── ADMIN ──────────────────────────────────
export const adminAPI = {
  dashboard: () => api.get('/admin/dashboard'),
  users: () => api.get('/admin/users'),
  updateUserStatus: (userId, status) => api.patch(`/admin/users/${userId}/status`, null, { params: { status } }),
};

export default api;
