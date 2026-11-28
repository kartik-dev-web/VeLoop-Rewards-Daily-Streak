const AuditLog = require('../models/AuditLog');

/**
 * Saves a security-diary entry. It must NEVER break the main flow, so failures are
 * swallowed (and logged). `req` is optional (ip / user-agent).
 */
async function log(event, userId, details = {}, req = null) {
  try {
    await AuditLog.create({
      event,
      userId,
      details,
      ip: req?.ip,
      userAgent: req?.headers?.['user-agent'],
    });
  } catch (err) {
    console.error('[audit] failed to write log:', err.message);
  }
}

module.exports = { log };
