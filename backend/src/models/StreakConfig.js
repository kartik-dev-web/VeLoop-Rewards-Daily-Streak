const mongoose = require('mongoose');

/** Single settings document. The backend (not React) owns every one of these values. */
const streakConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'DAILY_STREAK' },
    totalDays: { type: Number, required: true, default: 7, min: 1 },
    // Wait after a claim before the next day opens.
    claimIntervalHours: { type: Number, required: true, default: 24, min: 0 },
    // How long the next day stays open before the streak is considered missed.
    claimWindowHours: { type: Number, required: true, default: 24, min: 0 },
    resetRule: { type: String, default: 'RESET_TO_DAY_1' },
    // Minimum time the demo ad must be shown, enforced by the server.
    cpaMinSeconds: { type: Number, default: 5, min: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StreakConfig', streakConfigSchema);
