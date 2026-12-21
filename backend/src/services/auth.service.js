const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const { AppError } = require('../utils/AppError');
const { verifyGoogleCredential } = require('./google');

function signToken(user) {
  return jwt.sign({ sub: String(user._id) }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

async function register({ name, email, password }) {
  if (await User.exists({ email })) throw new AppError('EMAIL_TAKEN');

  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    if (err.code === 11000) throw new AppError('EMAIL_TAKEN');
    throw err;
  }
  await Wallet.create({ userId: user._id });

  return { user, token: signToken(user) };
}

// A real bcrypt hash of a random string, compared against when the account does not exist or has
// no password, so those cases cost the same time as a wrong password (no timing difference).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same error for "no such user", "Google-only account" and "wrong password" so accounts can't be probed.
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) throw new AppError('INVALID_CREDENTIALS');
  return { user, token: signToken(user) };
}

/**
 * "Sign in with Google". The browser sends Google's ID token; we verify it ourselves
 * (signature, audience, expiry, verified email) and only then log the user in.
 *  - known Google account            -> log in
 *  - existing email+password account -> link Google to it (Google verified the same email), log in
 *  - new email                       -> create the account and its wallet, log in
 */
async function loginWithGoogle({ credential }) {
  const { googleId, email, name } = await verifyGoogleCredential(credential);

  // 1) A returning Google user.
  let user = await User.findOne({ googleId });
  if (user) return { user, token: signToken(user) };

  // 2) An account with this email already exists: link Google to it. The update only applies when
  //    the account has no Google id yet, so one email can never be taken over by a second Google account.
  if (await User.exists({ email })) {
    user = await User.findOneAndUpdate(
      { email, $or: [{ googleId: { $exists: false } }, { googleId: null }] },
      { $set: { googleId } },
      { new: true }
    );
    if (!user) throw new AppError('GOOGLE_AUTH_FAILED', {}, `${email} is already linked to a different Google account`);
    return { user, token: signToken(user) };
  }

  // 3) A brand-new user.
  try {
    user = await User.create({ name, email, googleId });
  } catch (err) {
    if (err.code !== 11000) throw err;
    // Two first-time logins raced and the other one created it: use that account.
    user = await User.findOne({ $or: [{ googleId }, { email }] });
    if (!user) throw err;
    return { user, token: signToken(user) };
  }
  await Wallet.create({ userId: user._id });
  return { user, token: signToken(user) };
}

module.exports = { register, login, loginWithGoogle, signToken };
