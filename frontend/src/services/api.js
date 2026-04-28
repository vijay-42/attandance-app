import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('faceattend_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Admin Auth
export const adminRegister = async (name, email, password) => (await api.post('/admin/register', { name, email, password })).data;
export const adminLogin = async (email, password) => (await api.post('/admin/login', { email, password })).data;
export const adminVerifyToken = async () => (await api.get('/admin/verify')).data;

// Settings
export const getSettings = async () => (await api.get('/settings')).data;
export const updateSettings = async (data) => (await api.put('/settings', data)).data;

// Shifts
export const getShifts = async () => (await api.get('/shifts')).data;
export const createShift = async (data) => (await api.post('/shifts', data)).data;
export const updateShift = async (id, data) => (await api.put(`/shifts/${id}`, data)).data;
export const deleteShift = async (id) => (await api.delete(`/shifts/${id}`)).data;

// Holidays
export const getHolidays = async () => (await api.get('/holidays')).data;
export const createHoliday = async (data) => (await api.post('/holidays', data)).data;
export const deleteHoliday = async (id) => (await api.delete(`/holidays/${id}`)).data;

// Users
export const registerUser = async (formData) => {
  const res = await api.post('/users/register', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
};
export const getUsers = async (department) => {
  const params = {};
  if (department) params.department = department;
  return (await api.get('/users', { params })).data;
};
export const getUsersWithDescriptors = async (department) => {
  const params = {};
  if (department) params.department = department;
  return (await api.get('/users/descriptors', { params })).data;
};
export const getDepartments = async () => (await api.get('/users/departments')).data;
export const updateUser = async (id, data) => (await api.put(`/users/${id}`, data)).data;
export const deleteUser = async (id) => (await api.delete(`/users/${id}`)).data;
export const deleteUserFingerprint = async (id) => (await api.delete(`/users/${id}/fingerprint`)).data;

// Leaves
export const getLeaves = async (params = {}) => (await api.get('/leaves', { params })).data;
export const applyLeave = async (data) => (await api.post('/leaves', data)).data;
export const updateLeaveStatus = async (id, status) => (await api.put(`/leaves/${id}/status`, { status })).data;
export const deleteLeave = async (id) => (await api.delete(`/leaves/${id}`)).data;

// Bulk import
export const bulkImportUsers = async (users) => (await api.post('/users/bulk-import', { users })).data;

// Attendance
export const markAttendance = async (userId, photo) => (await api.post('/attendance', { userId, photo })).data;
export const getLiveRoster = async () => (await api.get('/attendance/live')).data;
export const getHeatmap = async (year, month) => (await api.get('/attendance/heatmap', { params: { year, month } })).data;
export const getAttendance = async (params = {}) => (await api.get('/attendance', { params })).data;
export const getAnalytics = async (days = 30) => (await api.get('/attendance/analytics', { params: { days } })).data;
export const getUserStats = async (userId) => (await api.get(`/attendance/stats/${userId}`)).data;
export const getTodayContext = async () => (await api.get('/attendance/today-context')).data;

// Fingerprint
export const fingerprintRegisterOptions = async (userId) => (await api.post('/fingerprint/register-options', { userId })).data;
export const fingerprintRegisterVerify = async (userId, credential) => (await api.post('/fingerprint/register-verify', { userId, credential })).data;
export const fingerprintAuthOptions = async (userId) => (await api.post('/fingerprint/auth-options', { userId })).data;
export const fingerprintAuthVerify = async (userId, credential) => (await api.post('/fingerprint/auth-verify', { userId, credential })).data;

export default api;
