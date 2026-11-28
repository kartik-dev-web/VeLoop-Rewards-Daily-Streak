const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const { AppError } = require('../utils/AppError');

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

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same error for "no such user" and "wrong password" so emails can't be probed.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError('INVALID_CREDENTIALS');
  }
  return { user, token: signToken(user) };
}

module.exports = { register, login, signToken };
