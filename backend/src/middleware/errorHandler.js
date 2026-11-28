const { ZodError } = require('zod');
const { AppError, MESSAGES } = require('../utils/AppError');
const { env } = require('../config/env');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let appErr = err;

  if (err instanceof ZodError) {
    appErr = new AppError('VALIDATION_ERROR', {
      fields: err.issues.map((i) => i.path.join('.')),
    });
  } else if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    appErr = new AppError('UNAUTHORIZED');
  } else if (err && err.code === 11000) {
    appErr = new AppError('DUPLICATE_CLAIM');
  } else if (err && err.type === 'entity.parse.failed') {
    appErr = new AppError('VALIDATION_ERROR');
  } else if (err && err.type === 'entity.too.large') {
    appErr = new AppError('PAYLOAD_TOO_LARGE'); // body-parser limit (10kb) exceeded
  } else if (!err || !err.isAppError) {
    // Unknown error: log everything server-side, send nothing internal to the user.
    console.error('[unhandled]', err);
    appErr = new AppError('SERVER_ERROR');
  } else if (err.internal && !env.isTest) {
    console.warn(`[${err.code}] ${err.internal}`);
  }

  res.status(appErr.status).json({
    success: false,
    code: appErr.code,
    message: appErr.message || MESSAGES.SERVER_ERROR,
    ...appErr.extra,
  });
}

function notFound(req, res, next) {
  next(new AppError('NOT_FOUND'));
}

module.exports = { errorHandler, notFound };
