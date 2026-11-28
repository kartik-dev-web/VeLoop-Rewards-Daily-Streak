const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const User = require('../models/User');
const { AppError } = require('../utils/AppError');
const { asyncHandler } = require('../utils/helpers');

/**
 * Identity comes ONLY from the verified JWT. Nothing in the body, query or params
 * is ever used to decide who the user is.
 */
const requireAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('UNAUTHORIZED');

  const payload = jwt.verify(token, env.JWT_SECRET); // throws -> errorHandler -> 401
  const user = await User.findById(payload.sub);
  if (!user) throw new AppError('UNAUTHORIZED');

  req.user = user;
  next();
});

module.exports = { requireAuth };
