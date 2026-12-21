const { createRemoteJWKSet, jwtVerify } = require('jose');
const { env } = require('../config/env');
const { AppError } = require('../utils/AppError');

// Firebase signs its ID tokens with Google's rotating "securetoken" keys; jose fetches and caches them.
const FIREBASE_KEYS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let keys; // created lazily so the app starts fine when Google sign-in is not configured

/**
 * Verifies the Firebase ID token ("credential") the browser got after a Google sign-in and returns the
 * trusted profile. We check the signature against Google's public keys, the algorithm, the expiry, that
 * the issuer and audience are OUR Firebase project (a token from another project is rejected) and that
 * the user really signed in with Google. Nothing the browser says about who the user is is trusted
 * without this check.
 */
async function verifyGoogleCredential(credential) {
  const projectId = env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new AppError('GOOGLE_UNAVAILABLE', {}, 'FIREBASE_PROJECT_ID is not configured');
  keys = keys || createRemoteJWKSet(new URL(FIREBASE_KEYS_URL));

  let payload;
  try {
    ({ payload } = await jwtVerify(credential, keys, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    }));
  } catch (err) {
    throw new AppError('GOOGLE_AUTH_FAILED', {}, `Firebase token rejected: ${err.message}`);
  }

  const firebase = payload.firebase || {};
  // Only accept people who signed in with Google (not another provider enabled later in the console).
  const googleId = firebase.sign_in_provider === 'google.com' && firebase.identities?.['google.com']?.[0];
  if (!payload.sub || !payload.email || !googleId) throw new AppError('GOOGLE_AUTH_FAILED', {}, 'Token is not a Google sign-in with an email');
  // An address Google has not verified could belong to someone else: never trust it.
  if (payload.email_verified !== true) throw new AppError('GOOGLE_AUTH_FAILED', {}, 'Google email is not verified');

  return {
    googleId: String(googleId),
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || payload.email.split('@')[0]).trim().slice(0, 80),
  };
}

module.exports = { verifyGoogleCredential };
