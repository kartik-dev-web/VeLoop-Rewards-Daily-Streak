const crypto = require('crypto');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** e.g. STREAK-A1B2C3D4 */
function generateRef(prefix = 'STREAK') {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

module.exports = { asyncHandler, generateRef };
