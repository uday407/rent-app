import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8080/api';
export const API_ORIGIN = API_BASE.replace(/\/api\/?$/, '');
export const resolveMediaUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
};

const api = axios.create({
  baseURL: API_BASE,
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const RETRYABLE_STATUSES = new Set([502, 503, 504]);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const isIdempotentGet = config && (config.method || '').toLowerCase() === 'get';
    const isTransientFailure = !error.response || RETRYABLE_STATUSES.has(error.response.status);

    if (isIdempotentGet && isTransientFailure && !config.__retried) {
      config.__retried = true;
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return api.request(config);
    }

    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data),
};

export const profileAPI = {
  getMe: () => api.get('/profile/me'),
  updateMe: (data) => api.put('/profile/me', data),
  changePassword: (data) => api.post('/profile/change-password', data),
  changeEmail: (data) => api.post('/profile/change-email', data),
};

export const paymentGatewayAPI = {
  getConfig: () => api.get('/payments/config'),
  createOrder: (data) => api.post('/payments/orders', data),
  verify: (data) => api.post('/payments/verify', data),
  submitDirectUpi: (data) => api.post('/payments/direct-upi/submit', data),
  approveDirectUpi: (txId, approve = true) => api.post(`/payments/${txId}/approve-direct-upi`, null, { params: { approve } }),
  myHistory: () => api.get('/payments/my-history'),
  landlordHistory: () => api.get('/payments/landlord-history'),
};

export const aiAPI = {
  smartSearch: (data) => api.post('/ai/smart-search', data),
  rentEstimate: (data) => api.post('/ai/rent-estimate', data),
  triageMaintenance: (data) => api.post('/ai/triage-maintenance', data),
  roommateInsight: (targetUserId) => api.post('/ai/roommate-insight', { targetUserId }),
  chat: (message, language) => api.post('/ai/chat', { message, language }),
  compareProperties: (propertyIds) => api.post('/ai/compare', { propertyIds }),
};

export const propertyAPI = {
  search: (params) => api.get('/properties/search', { params }),
  getById: (id) => api.get(`/properties/${id}`),
  getBeds: (id) => api.get(`/properties/${id}/beds`),
  create: (data) => api.post('/properties/create', data),
  myProperties: () => api.get('/properties/my-properties'),
  verificationQueue: () => api.get('/properties/verification-queue'),
  verify: (id, data) => api.post(`/properties/${id}/verify`, data),
  pending: () => api.get('/properties/pending'),
  allAdmin: () => api.get('/properties/all'),
  updateStatus: (id, status) => api.patch(`/properties/${id}/status`, null, { params: { status } }),
  updateMediaItems: (id, data) => api.patch(`/properties/${id}/media-items`, data),
  toggleActive: (id, active) => api.patch(`/properties/${id}/toggle-active`, null, { params: { active } }),
  deleteProperty: (id) => api.delete(`/properties/${id}`),
};

export const roomBedAPI = {
  createRoom: (data) => api.post('/rooms/create', data),
  createBed: (data) => api.post('/beds/create', data),
  updateRoomMediaItems: (roomId, data) => api.patch(`/rooms/${roomId}/media-items`, data),
  updateBedMediaItems: (bedId, data) => api.patch(`/beds/${bedId}/media-items`, data),
  updateBedPricing: (bedId, data) => api.patch(`/beds/${bedId}/pricing`, data),
};

export const bookingAPI = {
  holdBed: (bedId) => api.post(`/bookings/hold/${bedId}`),
  confirm: (bookingId) => api.post(`/bookings/${bookingId}/confirm`),
  cancel: (bookingId) => api.post(`/bookings/${bookingId}/cancel`),
  moveIn: (bookingId) => api.post(`/bookings/${bookingId}/move-in`),
  moveOut: (bookingId) => api.post(`/bookings/${bookingId}/move-out`),
  myBookings: () => api.get('/bookings/my'),
  landlordBookings: () => api.get('/bookings/landlord'),
  allBookings: () => api.get('/bookings/all'),
};

export const financeAPI = {
  myLeases: () => api.get('/leases/my'),
  landlordLeases: () => api.get('/leases/landlord'),
  allLeases: () => api.get('/leases/all'),
  submitNotice: (leaseId, expectedMoveOutDate) => api.post(`/leases/${leaseId}/notice`, { expectedMoveOutDate }),
  reviseLeaseRent: (leaseId, data) => api.patch(`/leases/${leaseId}/revise-rent`, data),
  myRent: () => api.get('/rent/my'),
  landlordRent: () => api.get('/rent/landlord'),
  allRent: () => api.get('/rent/all'),
  generateInvoice: (data) => api.post('/rent/generate', data),
  generateBulkInvoices: (data) => api.post('/rent/generate-bulk', data),
  payRent: (paymentId, data) => api.post(`/rent/${paymentId}/pay`, data),
};

export const roommateAPI = {
  getPreferences: () => api.get('/preferences/me'),
  savePreferences: (data) => api.put('/preferences/me', data),
  getMatches: () => api.get('/roommates/matches'),
  sendConnect: (data) => api.post('/roommates/connect', data),
  respondConnect: (requestId, status) => api.patch(`/roommates/connect/${requestId}`, null, { params: { status } }),
  myConnections: () => api.get('/roommates/connections'),
  getChat: (connectRequestId) => api.get(`/roommates/chat/${connectRequestId}`),
  sendChat: (connectRequestId, content) => api.post(`/roommates/chat/${connectRequestId}`, { content }),
};

export const maintenanceAPI = {
  create: (data) => api.post('/maintenance/create', data),
  myTickets: () => api.get('/maintenance/my'),
  landlordTickets: () => api.get('/maintenance/landlord'),
  assignedTickets: () => api.get('/maintenance/assigned'),
  propertyTickets: (propertyId) => api.get(`/maintenance/property/${propertyId}`),
  assign: (ticketId, agentId) => api.patch(`/maintenance/${ticketId}/assign/${agentId}`),
  resolve: (ticketId, notes) => api.patch(`/maintenance/${ticketId}/resolve`, null, { params: { resolutionNotes: notes } }),
  close: (ticketId) => api.patch(`/maintenance/${ticketId}/close`),
  all: () => api.get('/maintenance/all'),
};

export const operationsAPI = {
  requestVisit: (data) => api.post('/visits/request', data),
  myVisits: () => api.get('/visits/my'),
  updateVisitStatus: (visitId, status) => api.patch(`/visits/${visitId}/status`, null, { params: { status } }),
  uploadFile: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post('/media/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  addAuditMedia: (data) => api.post('/audit/media', data),
  getBookingMedia: (bookingId) => api.get(`/audit/media/booking/${bookingId}`),
  getPropertyMedia: (propertyId) => api.get(`/audit/media/property/${propertyId}`),
  raiseDispute: (data) => api.post('/disputes/create', data),
  myDisputes: () => api.get('/disputes/my'),
  resolveDispute: (disputeId, data) => api.patch(`/disputes/${disputeId}/resolve`, data),
  myNotifications: () => api.get('/notifications/my'),
  unreadCount: () => api.get('/notifications/unread-count'),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};

export const adminAPI = {
  dashboard: () => api.get('/admin/dashboard'),
  users: () => api.get('/admin/users'),
  createUser: (data) => api.post('/admin/users', data),
  agents: () => api.get('/admin/agents'),
  updateUserStatus: (userId, status) => api.patch(`/admin/users/${userId}/status`, null, { params: { status } }),
  verifyAadhaar: (userId, status) => api.patch(`/admin/users/${userId}/verify-aadhaar`, null, { params: { status } }),
  updateUserEmail: (userId, newEmail) => api.patch(`/admin/users/${userId}/email`, { newEmail }),
  resetUserPassword: (userId, newPassword) => api.patch(`/admin/users/${userId}/reset-password`, { newPassword }),
  auditLogs: () => api.get('/admin/audit-logs'),
  addListingPhoto: (data) => api.post('/admin/media/listing/add', data),
  removeListingPhoto: (data) => api.post('/admin/media/listing/remove', data),
  allAuditMedia: () => api.get('/admin/media/audit'),
  moderateAuditMedia: (mediaId, data) => api.patch(`/admin/media/audit/${mediaId}/moderate`, data),
  deleteAuditMedia: (mediaId, reason) => api.delete(`/admin/media/audit/${mediaId}`, { params: { reason } }),
};

export const supportAPI = {
  myMessages: () => api.get('/support/my'),
  sendMyMessage: (message) => api.post('/support/my', { message }),
  threads: () => api.get('/support/threads'),
  threadByUser: (userId) => api.get(`/support/threads/${userId}`),
  replyToUser: (userId, message) => api.post(`/support/threads/${userId}`, { message }),
};

export default api;
