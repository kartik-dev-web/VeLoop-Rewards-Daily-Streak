/**
 * Public Firebase web config (these values are meant to be in the browser; they are not secrets).
 * Firebase is used ONLY to run the Google popup. Identity still comes from our API, which verifies
 * the Firebase ID token and issues its own JWT. Empty = "Continue with Google" is switched off.
 */
const read = (v) => (v || '').trim();

export const FIREBASE_CONFIG = {
  apiKey: read(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: read(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: read(import.meta.env.VITE_FIREBASE_PROJECT_ID),
};

export const GOOGLE_ENABLED = Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.authDomain && FIREBASE_CONFIG.projectId);
