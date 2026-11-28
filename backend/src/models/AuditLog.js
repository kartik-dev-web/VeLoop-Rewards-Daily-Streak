const mongoose = require('mongoose');

const EVENTS = [
  'STREAK_CLAIM_REQUEST',
  'STREAK_CLAIM_SUCCESS',
  'STREAK_CLAIM_REJECTED',
  'STREAK_RESET',
  'DUPLICATE_CLAIM',
  'INVALID_CLAIM',
];

/** Security diary to help investigate suspicious activity. */
const auditLogSchema = new mongoose.Schema(
  {
    event: { type: String, enum: EVENTS, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: String,
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('AuditLog', auditLogSchema);
module.exports.EVENTS = EVENTS;
