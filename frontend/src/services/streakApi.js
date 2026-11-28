import api from './api';

/** All Daily Streak / wallet calls live here. The backend is the source of truth. */
export const streakApi = {
  getStreak: () => api.get('/daily-streak').then((r) => r.data),
  getStatus: () => api.get('/daily-streak/status').then((r) => r.data),
  initiateClaim: () => api.post('/daily-streak/claim/initiate', {}).then((r) => r.data),
  confirmClaim: (claimToken) =>
    api.post('/daily-streak/claim/confirm', { claimToken }).then((r) => r.data),
  getHistory: (page = 1) => api.get('/daily-streak/history', { params: { page } }).then((r) => r.data),
};

/** Dev-only helpers (the backend does not mount these routes in production). */
export const devApi = {
  timeTravel: (hours) => api.post('/dev/time-travel', { hours }).then((r) => r.data),
  timeReset: () => api.post('/dev/time-reset').then((r) => r.data),
};

export const walletApi = {
  getWallet: () => api.get('/wallet').then((r) => r.data),
};
