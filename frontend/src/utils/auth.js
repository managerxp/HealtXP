import { api } from './api';

// which clinics or branches to offer for this email and password (empty when there is only one)
export const findBranches = async (email, password) =>
  (await api.post('/auth/login', { email, password, check_only: true })).data.hospitals || [];

export const login = async (email, password, hospital_id, code) => {
  const response = await api.post('/auth/login', {
    email,
    password,
    hospital_id,
    ...(code ? { code } : {})
  });
  return response.data;
};

export const verifyToken = async () => {
  const response = await api.get('/auth/verify');
  return response.data;
};

export const logout = () => {
  // drop the cookie that allows opening uploaded files; keepalive survives the redirect
  fetch(`${import.meta.env.VITE_API_URL}/auth/logout`, { method: 'POST', keepalive: true }).catch(() => {});
  localStorage.removeItem('token');
  window.location.href = '/login';
};

export const getToken = () => {
  return localStorage.getItem('token');
};

export const setAuthToken = (token) => {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};