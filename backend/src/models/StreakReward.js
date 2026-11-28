const mongoose = require('mongoose');

/** One document per streak day. Edit these to change rewards - no React change needed. */
const streakRewardSchema = new mongoose.Schema(
  {
    day: { type: Number, required: true, unique: true, min: 1 },
    rewardType: { type: String, enum: ['VES', 'GIFT_CARD'], required: true },
    currency: { type: String, enum: ['VES', 'INR'], required: true },
    amount: { type: Number, required: true, min: 0 },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    // Identifier only; the frontend maps it to a bundled image.
    assetType: { type: String, enum: ['coin', 'gift-box', 'amazon-card', 'crown'], required: true },
    badge: { type: String, default: null },
    active: { type: Boolean, default: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StreakReward', streakRewardSchema);
