const rateLimit = require('express-rate-limit');
const { AppError } = require('../utils/AppError');
const { env } = require('../config/env');

const handler = (req, res, next) => next(new AppError('TOO_MANY_REQUESTS'));
const skip = () => env.isTest;

/** Claim endpoints: at most 10 calls per minute per user (falls back to IP). */
const claimLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user ? String(req.user._id) : req.ip),
  handler,
  skip,
  validate: { keyGeneratorIpFallback: false },
});

/** Login / register: slow down password guessing. */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
  skip,
});

module.exports = { claimLimiter, authLimiter };
