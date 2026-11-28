const mongoose = require('mongoose');

/**
 * Remembers a claim that has been initiated (validated) but not yet confirmed - i.e. the
 * user is watching the demo ad. The ad itself never grants anything; only confirmClaim does.
 */
const claimSessionSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    cycleId: { type: mongoose.Schema.Types.ObjectId, ref: 'StreakCycle', required: true },
    day: { type: Number, required: true },
    status: { type: String, enum: ['PENDING', 'CONFIRMED', 'EXPIRED'], default: 'PENDING' },
    createdAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    // Saved response so a repeated confirm returns the same answer (idempotency).
    result: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: false }
);

// TTL index: MongoDB removes old sessions automatically.
claimSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
claimSessionSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('ClaimSession', claimSessionSchema);
