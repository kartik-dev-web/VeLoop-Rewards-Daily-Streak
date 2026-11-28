const mongoose = require('mongoose');

/**
 * One 7-day round for one user. lastClaimedDay is the key field: the day that is due
 * is always lastClaimedDay + 1 (see streak.service.calculateCurrentDay).
 */
const streakCycleSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cycleNumber: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['ACTIVE', 'COMPLETED', 'BROKEN'], default: 'ACTIVE' },
    // Why this cycle exists. RESET drives the "streak has been reset" banner (until first claim).
    startReason: { type: String, enum: ['FIRST', 'COMPLETED', 'RESET'], default: 'FIRST' },
    // For RESET cycles: the day the user missed (shown briefly with the reset message).
    missedDay: { type: Number, default: null },
    lastClaimedDay: { type: Number, default: 0, min: 0 },
    lastClaimAt: { type: Date, default: null },
    nextClaimAt: { type: Date, default: null }, // lastClaimAt + claimIntervalHours
    windowEndsAt: { type: Date, default: null }, // nextClaimAt + claimWindowHours
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// A user can only ever have ONE active cycle (blocks racing "create cycle" calls).
streakCycleSchema.index(
  { userId: 1 },
  { unique: true, partialFilterExpression: { status: 'ACTIVE' }, name: 'one_active_cycle_per_user' }
);

module.exports = mongoose.model('StreakCycle', streakCycleSchema);
