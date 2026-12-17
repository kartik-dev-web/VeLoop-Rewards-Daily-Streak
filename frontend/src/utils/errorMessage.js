const MESSAGES = {
  ALREADY_CLAIMED: 'This reward has already been claimed.',
  DUPLICATE_CLAIM: 'This reward has already been claimed.',
  STILL_LOCKED: 'Your next reward is not available yet.',
  STREAK_RESET: 'Your streak has been reset. Start again from Day 1.',
  UNAUTHORIZED: 'Please log in to continue.',
  INVALID_CREDENTIALS: 'Incorrect email or password.',
  EMAIL_TAKEN: 'An account with this email already exists. Try logging in instead.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a moment.',
  SERVER_ERROR: 'Unable to process your reward. Please try again.',
};

/** Maps an Axios error to a friendly message. Never shows raw error names/stack traces. */
export function errorMessage(error) {
  const code = error?.response?.data?.code;
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (error?.response?.data?.message) return error.response.data.message;
  // Axios gives ECONNABORTED / ETIMEDOUT when the request outlived its time limit.
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return 'The server is taking longer than usual to respond (it may be waking up). Please try again in a moment.';
  }
  if (error?.response) return MESSAGES.SERVER_ERROR;
  if (error?.request) return 'Cannot reach the server. Check your connection and try again.';
  // Not a network problem at all (e.g. a bug or blocked storage): do not blame the connection.
  return 'Something went wrong. Please try again.';
}
