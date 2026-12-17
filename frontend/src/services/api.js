import axios from 'axios';

const TOKEN_KEY = 'veloop_token';

/**
 * Where the login token lives. localStorage can throw (private mode, blocked site data), so every
 * access is guarded and falls back to memory for the current tab - login must never fail just
 * because the browser refuses to store a token.
 */
const memory = { token: null };
export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY) || memory.token;
    } catch {
      return memory.token;
    }
  },
  set: (t) => {
    memory.token = t;
    try {
      localStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* storage blocked: the in-memory copy keeps this tab logged in */
    }
  },
  clear: () => {
    memory.token = null;
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

/**
 * The single Axios instance. Components never import axios directly.
 * The timeout is generous on purpose: free hosting tiers put the API to sleep when idle and the
 * first request after a break can take up to a minute to be answered.
 */
export const REQUEST_TIMEOUT_MS = 60000;

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: REQUEST_TIMEOUT_MS,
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

/**
 * Fire-and-forget request to the health endpoint, sent as soon as the app opens. If the API host
 * is asleep this starts waking it while the user is still typing their details.
 */
export function warmUpServer() {
  return api
    .get('/health', { timeout: 90000 })
    .then(() => true)
    .catch(() => false);
}

export default api;
