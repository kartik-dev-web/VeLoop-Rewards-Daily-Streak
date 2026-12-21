const { OAuth2Client } = require('google-auth-library');
const { env } = require('../config/env');
const { AppError } = require('../utils/AppError');

let client; // created lazily so the app starts fine when Google sign-in is not configured

/**
 * Verifies a Google ID token ("credential") sent by the browser and returns the trusted profile.
 * The library checks the signature against Google's public keys, the issuer, the expiry and that
 * the token was issued for OUR client id (audience) - a token made for another app is rejected.
 * Nothing the browser says about who the user is (name, email) is trusted without this check.
 */
async function verifyGoogleCredential(credential) {
  if (!env.GOOGLE_CLIENT_ID) throw new AppError('GOOGLE_UNAVAILABLE', {}, 'GOOGLE_CLIENT_ID is not configured');
  client = client || new OAuth2Client(env.GOOGLE_CLIENT_ID);

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch (err) {
    throw new AppError('GOOGLE_AUTH_FAILED', {}, `Google token rejected: ${err.message}`);
  }
  if (!payload || !payload.sub || !payload.email) throw new AppError('GOOGLE_AUTH_FAILED', {}, 'Google token has no subject/email');
  // An address Google has not verified could belong to someone else: never trust it.
  if (payload.email_verified !== true) throw new AppError('GOOGLE_AUTH_FAILED', {}, 'Google email is not verified');

  return {
    googleId: String(payload.sub),
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || payload.given_name || payload.email.split('@')[0]).trim().slice(0, 80),
  };
}

module.exports = { verifyGoogleCredential };
