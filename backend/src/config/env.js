const path = require('path');

// Always load backend/.env, no matter which folder the server is started from.
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  // "Sign in with Google" runs through Firebase Auth: our Firebase project id (public value). Empty = feature off.
  FIREBASE_PROJECT_ID: (process.env.FIREBASE_PROJECT_ID || '').trim(),
};

// Hosting platforms announce themselves with their own variables. If we are running on one,
// we are in production EVEN IF NODE_ENV was forgotten - this keeps the dev-only time-travel
// routes from ever being mounted on a live deployment by mistake.
const hostedRuntime = Boolean(process.env.VERCEL || process.env.RENDER || process.env.RAILWAY_ENVIRONMENT);

env.isProduction = env.NODE_ENV === 'production' || hostedRuntime;
env.isTest = env.NODE_ENV === 'test' && !hostedRuntime;

// CLIENT_URL may hold several allowed frontend origins, comma-separated
// (e.g. the production URL plus a preview URL). Trailing slashes are ignored.
env.CLIENT_ORIGINS = env.CLIENT_URL.split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

/** Fail fast at startup when a required variable is missing or unsafe. */
function assertEnv() {
  const missing = ['MONGO_URI', 'JWT_SECRET'].filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (env.isProduction && env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }
}

module.exports = { env, assertEnv };
