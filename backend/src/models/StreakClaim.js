const mongoose = require('mongoose');

/** Streak history: one document per successful claim. */
const streakClaimSchema = new mongoose.Schema(
  {
    claimId: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    cycleId: { type: mongoose.Schema.Types.ObjectId, ref: 'StreakCycle', required: true },
    day: { type: Number, required: true, min: 1 },
    rewardId: { type: mongoose.Schema.Types.ObjectId, ref: 'StreakReward', required: true },
    // Copy of the reward at claim time, in case the configuration changes later.
    rewardSnapshot: {
      rewardType: String,
      currency: String,
      amount: Number,
      title: String,
    },
    status: { type: String, enum: ['SUCCESS'], default: 'SUCCESS' },
    claimedAt: { type: Date, required: true },
    transactionId: { type: String, required: true },
  },
  { timestamps: true }
);

// Last safety net against double claims: MongoDB refuses the 2nd insert (E11000).
streakClaimSchema.index({ userId: 1, cycleId: 1, day: 1 }, { unique: true });
streakClaimSchema.index({ userId: 1, claimedAt: -1 });

module.exports = mongoose.model('StreakClaim', streakClaimSchema);
