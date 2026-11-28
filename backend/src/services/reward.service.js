const StreakConfig = require('../models/StreakConfig');
const StreakReward = require('../models/StreakReward');
const { AppError } = require('../utils/AppError');

const DEFAULTS = { totalDays: 7, claimIntervalHours: 24, claimWindowHours: 24, cpaMinSeconds: 5, active: true };

/** The streak settings document (interval, window, total days...). Owned by the backend/DB. */
async function getConfig() {
  const cfg = await StreakConfig.findOne({ key: 'DAILY_STREAK' }).lean();
  return cfg || { ...DEFAULTS };
}

async function getActiveRewards() {
  return StreakReward.find({ active: true }).sort({ day: 1 }).lean();
}

/** Reward row for a day. The claim amount ALWAYS comes from here, never from the request. */
async function getRewardForDay(day, session) {
  const reward = await StreakReward.findOne({ day, active: true }).session(session || null).lean();
  if (!reward) throw new AppError('INVALID_CLAIM', {}, `No active reward configured for day ${day}`);
  return reward;
}

async function getUltimateReward(totalDays) {
  return StreakReward.findOne({ day: totalDays, active: true }).lean();
}

/** Shape sent to the frontend for one reward. */
function toRewardDto(r) {
  return {
    type: r.rewardType,
    currency: r.currency,
    amount: r.amount,
    title: r.title,
    subtitle: r.subtitle,
    assetType: r.assetType,
    badge: r.badge || null,
    label: r.currency === 'INR' ? `₹${r.amount} ${r.subtitle}`.trim() : `+${r.amount} VEs`,
  };
}

module.exports = { getConfig, getActiveRewards, getRewardForDay, getUltimateReward, toRewardDto };
