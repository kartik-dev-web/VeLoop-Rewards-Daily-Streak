/** Friendly, user-safe messages keyed by error code. */
const MESSAGES = {
  ALREADY_CLAIMED: 'This reward has already been claimed.',
  STILL_LOCKED: 'Your next reward is not available yet.',
  STREAK_RESET: 'Your streak has been reset. Start again from Day 1.',
  UNAUTHORIZED: 'Please log in to continue.',
  FORBIDDEN: 'You are not allowed to do that.',
  INVALID_CLAIM: 'Unable to process your reward. Please try again.',
  DUPLICATE_CLAIM: 'This reward has already been claimed.',
  VALIDATION_ERROR: 'Some of the details you entered are not valid.',
  EMAIL_TAKEN: 'An account with this email already exists.',
  GOOGLE_AUTH_FAILED: 'We could not verify your Google sign-in. Please try again.',
  GOOGLE_UNAVAILABLE: 'Google sign-in is not available right now.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  ACCOUNT_BLOCKED: 'This account is not eligible to claim rewards.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a moment.',
  PAYLOAD_TOO_LARGE: 'That request is too large.',
  NOT_FOUND: 'We could not find what you were looking for.',
  SERVER_ERROR: 'Unable to process your reward. Please try again.',
};

const STATUS = {
  ALREADY_CLAIMED: 409,
  STILL_LOCKED: 400,
  STREAK_RESET: 409,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  INVALID_CLAIM: 400,
  DUPLICATE_CLAIM: 409,
  VALIDATION_ERROR: 400,
  EMAIL_TAKEN: 409,
  GOOGLE_AUTH_FAILED: 401,
  GOOGLE_UNAVAILABLE: 503,
  INVALID_CREDENTIALS: 401,
  ACCOUNT_BLOCKED: 403,
  TOO_MANY_REQUESTS: 429,
  PAYLOAD_TOO_LARGE: 413,
  NOT_FOUND: 404,
  SERVER_ERROR: 500,
};

class AppError extends Error {
  /**
   * @param {string} code  one of the keys above
   * @param {object} [extra] safe extra fields returned to the client (e.g. nextClaimAt)
   * @param {string} [internal] detail that is logged but never sent to the client
   */
  constructor(code, extra = {}, internal) {
    super(MESSAGES[code] || MESSAGES.SERVER_ERROR);
    this.code = MESSAGES[code] ? code : 'SERVER_ERROR';
    this.status = STATUS[this.code];
    this.extra = extra;
    this.internal = internal;
    this.isAppError = true;
  }
}

module.exports = { AppError, MESSAGES };
