import axios from 'axios';

const TOKEN_KEY = 'veloop_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** The single Axios instance. Components never import axios directly. */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const code = error.response?.data?.code;
    // Expired/invalid token on a protected call: log out. (Failed login also returns 401,
    // but with INVALID_CREDENTIALS, which we leave to the login form.)
    if (error.response?.status === 401 && code === 'UNAUTHORIZED') onUnauthorized?.();
    return Promise.reject(error);
  }
);

export default api;
