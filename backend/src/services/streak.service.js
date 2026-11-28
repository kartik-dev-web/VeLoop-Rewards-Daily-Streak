/**
 * The brain of the Daily Streak. Every streak decision is made here, on the server, using
 * the server clock (utils/clock) and data stored in MongoDB. Nothing in a request body
 * (day, reward, streak, userId, ...) is ever trusted.
 *
 * Time rule (configurable in StreakConfig):
 *   next day OPENS  at lastClaimAt + claimIntervalHours          (= nextClaimAt)
 *   next day CLOSES at nextClaimAt + claimWindowHours            (= windowEndsAt)
 *   not claimed by windowEndsAt  =>  streak MISSED  =>  cycle BROKEN, new cycle at Day 1
 *
 * After Day 7 the cycle is COMPLETED; a new cycle starts at Day 1 and opens after the
 * normal interval (nextClaimAt of the completed cycle).
 */
const crypto = require('crypto');
const mongoose = require('mongoose');
const StreakCycle = require('../models/StreakCycle');
const StreakClaim = require('../models/StreakClaim');
const ClaimSession = require('../models/ClaimSession');
const { AppError } = require('../utils/AppError');
const clock = require('../utils/clock');
const rewardService = require('./reward.service');
const walletService = require('./wallet.service');
const transactionService = require('./transaction.service');
const audit = require('./audit.service');

const CLAIM_SESSION_TTL_MS = 5 * 60 * 1000;

/* ------------------------------ cycle lifecycle ------------------------------ */

/** The user's ACTIVE cycle; creates one (first visit / after completion / after reset). */
async function getOrCreateActiveCycle(userId, now) {
  const existing = await StreakCycle.findOne({ userId, status: 'ACTIVE' });
  if (existing) return existing;

  const last = await StreakCycle.findOne({ userId }).sort({ cycleNumber: -1 }).lean();
  const data = {
    userId,
    cycleNumber: (last?.cycleNumber || 0) + 1,
    status: 'ACTIVE',
    lastClaimedDay: 0,
    startedAt: now,
  };
  if (last?.status === 'COMPLETED') {
    data.startReason = 'COMPLETED';
    data.nextClaimAt = last.nextClaimAt; // Day 1 of the new cycle opens after the normal interval
  } else if (last?.status === 'BROKEN') {
    data.startReason = 'RESET';
    data.missedDay = last.lastClaimedDay + 1;
  }

  try {
    return await StreakCycle.create(data);
  } catch (err) {
    // Another request created it first (unique partial index) - just use that one.
    if (err.code === 11000) return StreakCycle.findOne({ userId, status: 'ACTIVE' });
    throw err;
  }
}

/** True when the user had a claim and the next day's window has fully passed. */
function checkMissedDay(cycle, now) {
  return cycle.lastClaimedDay >= 1 && !!cycle.windowEndsAt && now > cycle.windowEndsAt;
}

/** Marks the old cycle BROKEN and starts a fresh one at Day 1. Safe if two requests race. */
async function resetStreak(userId, cycle, now, req) {
  const res = await StreakCycle.updateOne(
    { _id: cycle._id, status: 'ACTIVE' },
    { $set: { status: 'BROKEN', endedAt: now } }
  );
  if (res.modifiedCount === 1) {
    await audit.log(
      'STREAK_RESET',
      userId,
      { cycleId: String(cycle._id), lastClaimedDay: cycle.lastClaimedDay, missedDay: cycle.lastClaimedDay + 1 },
      req
    );
  }
  return getOrCreateActiveCycle(userId, now);
}

/** Loads the cycle and applies the missed-day check first. */
async function loadCycle(userId, now, req) {
  let cycle = await getOrCreateActiveCycle(userId, now);
  let resetNow = false;
  if (checkMissedDay(cycle, now)) {
    cycle = await resetStreak(userId, cycle, now, req);
    resetNow = true;
  }
  return { cycle, resetNow };
}

/** The day that is due now. The ONLY source of "current day". */
const calculateCurrentDay = (cycle) => cycle.lastClaimedDay + 1;

/* -------------------------------- eligibility -------------------------------- */

/**
 * Every rule from the spec (section 12). Returns { eligible: true, day } or
 * { eligible: false, code, nextClaimAt? }.
 */
async function checkEligibility(user, cycle, config, now) {
  if (!config.active) return { eligible: false, code: 'INVALID_CLAIM' };
  if (user.status === 'BLOCKED') return { eligible: false, code: 'ACCOUNT_BLOCKED' };
  if (cycle.status !== 'ACTIVE') return { eligible: false, code: 'INVALID_CLAIM' };

  const day = calculateCurrentDay(cycle);
  if (day > config.totalDays) return { eligible: false, code: 'INVALID_CLAIM' };

  // Previous day must be claimed (defence in depth on top of lastClaimedDay).
  if (day > 1) {
    const prev = await StreakClaim.exists({ userId: user._id, cycleId: cycle._id, day: day - 1 });
    if (!prev) return { eligible: false, code: 'INVALID_CLAIM' };
  }

  if (await StreakClaim.exists({ userId: user._id, cycleId: cycle._id, day })) {
    return { eligible: false, code: 'ALREADY_CLAIMED' };
  }

  if (cycle.nextClaimAt && now < cycle.nextClaimAt) {
    return { eligible: false, code: 'STILL_LOCKED', nextClaimAt: cycle.nextClaimAt };
  }

  return { eligible: true, day };
}

/* ---------------------------------- page data --------------------------------- */

/** Card state for each reward day: CLAIMED / AVAILABLE / LOCKED / MISSED (+ isToday). */
function buildCardStates(cycle, rewards, now) {
  const due = calculateCurrentDay(cycle);
  const missed = checkMissedDay(cycle, now);

  return rewards.map((r) => {
    let status;
    if (r.day <= cycle.lastClaimedDay) status = 'CLAIMED';
    else if (r.day === due) {
      if (missed) status = 'MISSED';
      else if (cycle.nextClaimAt && now < cycle.nextClaimAt) status = 'LOCKED';
      else status = 'AVAILABLE';
    } else status = 'LOCKED';

    const card = {
      day: r.day,
      status,
      isToday: r.day === due,
      reward: rewardService.toRewardDto(r),
    };
    if (r.day === due && status === 'LOCKED') card.nextClaimAt = cycle.nextClaimAt;
    return card;
  });
}

/** GET /api/daily-streak - everything the page needs, calculated on the server. */
async function getStreakStatus(user, req) {
  const now = clock.now();
  const config = await rewardService.getConfig();
  const { cycle, resetNow } = await loadCycle(user._id, now, req);
  const rewards = await rewardService.getActiveRewards();
  const cards = buildCardStates(cycle, rewards, now);
  const today = cards.find((c) => c.isToday);
  const nextRewardRow = rewards.find((r) => r.day === calculateCurrentDay(cycle));
  const ultimate = await rewardService.getUltimateReward(config.totalDays);
  const balances = await walletService.getWallet(user._id);

  return {
    success: true,
    serverTime: now.toISOString(),
    streak: {
      cycleId: String(cycle._id),
      cycleNumber: cycle.cycleNumber,
      status: cycle.status,
      currentStreak: cycle.lastClaimedDay,
      currentDay: calculateCurrentDay(cycle),
      checkedIn: cycle.lastClaimedDay,
      totalRewards: rewards.length,
      nextClaimAt: cycle.nextClaimAt ? cycle.nextClaimAt.toISOString() : null,
      windowEndsAt: cycle.windowEndsAt ? cycle.windowEndsAt.toISOString() : null,
      canClaim: today?.status === 'AVAILABLE',
      wasReset: resetNow || (cycle.startReason === 'RESET' && cycle.lastClaimedDay === 0),
      missedDay: cycle.startReason === 'RESET' && cycle.lastClaimedDay === 0 ? cycle.missedDay : null,
    },
    stats: {
      totalRewards: rewards.length,
      checkedIn: cycle.lastClaimedDay,
      nextReward: nextRewardRow ? rewardService.toRewardDto(nextRewardRow) : null,
    },
    ultimateReward: ultimate
      ? {
          day: ultimate.day,
          ...rewardService.toRewardDto(ultimate),
          status: cards.find((c) => c.day === ultimate.day)?.status || 'LOCKED',
          unlockDay: ultimate.day,
        }
      : null,
    wallet: balances,
    claimConfig: { cpaMinSeconds: config.cpaMinSeconds },
    rewards: cards,
  };
}

/** GET /api/daily-streak/status - lighter payload for the "timer reached zero" refresh. */
async function getLightStatus(user, req) {
  const full = await getStreakStatus(user, req);
  const today = full.rewards.find((c) => c.isToday);
  return {
    success: true,
    serverTime: full.serverTime,
    currentDay: full.streak.currentDay,
    currentStreak: full.streak.currentStreak,
    todayStatus: today?.status || null,
    canClaim: full.streak.canClaim,
    nextClaimAt: full.streak.nextClaimAt,
    wasReset: full.streak.wasReset,
  };
}

/* ------------------------------------ claim ----------------------------------- */

// Maps a rejection to the audit events the spec lists (section 64).
const AUDIT_EVENT_FOR_REJECTION = {
  ALREADY_CLAIMED: 'DUPLICATE_CLAIM',
  INVALID_CLAIM: 'INVALID_CLAIM', // unknown/foreign/expired token, ad skipped, day mismatch...
};

async function reject(userId, req, code, details, extra) {
  await audit.log(AUDIT_EVENT_FOR_REJECTION[code] || 'STREAK_CLAIM_REJECTED', userId, { code, ...details }, req);
  throw new AppError(code, extra);
}

/**
 * Step 1 of a claim. Validates everything and creates a ClaimSession for the demo-ad step.
 * It gives NOTHING. The request body is ignored: the backend works out the day itself.
 */
async function initiateClaim(user, req) {
  const now = clock.now();
  await audit.log('STREAK_CLAIM_REQUEST', user._id, { step: 'initiate', body: Object.keys(req?.body || {}) }, req);

  const config = await rewardService.getConfig();
  const { cycle, resetNow } = await loadCycle(user._id, now, req);
  if (resetNow) await reject(user._id, req, 'STREAK_RESET', { step: 'initiate' });

  const elig = await checkEligibility(user, cycle, config, now);
  if (!elig.eligible) {
    await reject(user._id, req, elig.code, { step: 'initiate', day: calculateCurrentDay(cycle) },
      elig.nextClaimAt ? { nextClaimAt: elig.nextClaimAt.toISOString() } : {});
  }

  // Reuse a still-valid pending session so repeated clicks don't restart the ad timer.
  let session = await ClaimSession.findOne({
    userId: user._id, cycleId: cycle._id, day: elig.day, status: 'PENDING', expiresAt: { $gt: now },
  });
  if (!session) {
    session = await ClaimSession.create({
      token: crypto.randomUUID(),
      userId: user._id,
      cycleId: cycle._id,
      day: elig.day,
      createdAt: now,
      expiresAt: new Date(now.getTime() + CLAIM_SESSION_TTL_MS),
    });
  }

  const reward = await rewardService.getRewardForDay(elig.day);
  return {
    success: true,
    claimToken: session.token,
    day: elig.day,
    reward: rewardService.toRewardDto(reward),
    minAdSeconds: config.cpaMinSeconds,
    expiresAt: session.expiresAt.toISOString(),
    serverTime: now.toISOString(),
  };
}

/**
 * Step 2 - the ONLY function that gives a reward. Re-validates everything, then in ONE
 * MongoDB transaction: advance the cycle (conditional update), credit the wallet ($inc),
 * write the ledger row, write the claim (unique index) and confirm the session.
 */
async function confirmClaim(user, claimToken, req) {
  const now = clock.now();
  const config = await rewardService.getConfig();

  // 1. Session must belong to THIS user (another user's token = not found).
  const session = await ClaimSession.findOne({ token: claimToken, userId: user._id });
  if (!session) await reject(user._id, req, 'INVALID_CLAIM', { step: 'confirm', reason: 'unknown token' });

  // Idempotency: already confirmed -> same saved answer, no new reward.
  if (session.status === 'CONFIRMED' && session.result) {
    await audit.log('DUPLICATE_CLAIM', user._id, { step: 'confirm', day: session.day, replay: true }, req);
    return { ...session.result, idempotent: true };
  }
  if (session.status === 'EXPIRED' || session.expiresAt <= now) {
    await ClaimSession.updateOne({ _id: session._id, status: 'PENDING' }, { $set: { status: 'EXPIRED' } });
    await reject(user._id, req, 'INVALID_CLAIM', { step: 'confirm', reason: 'session expired' });
  }

  // The demo ad must have been shown for the minimum time (checked with SERVER time).
  const elapsedMs = now.getTime() - session.createdAt.getTime();
  const minMs = config.cpaMinSeconds * 1000;
  if (elapsedMs < minMs) {
    await reject(user._id, req, 'INVALID_CLAIM', { step: 'confirm', reason: 'ad too short' },
      { retryAfterSeconds: Math.ceil((minMs - elapsedMs) / 1000) });
  }

  // 2. Re-validate everything (time passes; other tabs may have claimed already).
  const { cycle, resetNow } = await loadCycle(user._id, now, req);
  if (resetNow) await reject(user._id, req, 'STREAK_RESET', { step: 'confirm' });

  const elig = await checkEligibility(user, cycle, config, now);
  if (!elig.eligible) {
    // Tab B after tab A claimed: if THIS token was already confirmed meanwhile, replay it.
    const fresh = await ClaimSession.findById(session._id);
    if (fresh?.status === 'CONFIRMED' && fresh.result) return { ...fresh.result, idempotent: true };
    await reject(user._id, req, elig.code, { step: 'confirm', day: session.day },
      elig.nextClaimAt ? { nextClaimAt: elig.nextClaimAt.toISOString() } : {});
  }
  if (elig.day !== session.day || String(cycle._id) !== String(session.cycleId)) {
    await reject(user._id, req, 'INVALID_CLAIM', { step: 'confirm', reason: 'session does not match current day' });
  }

  // 3. The transaction. Throwing inside rolls EVERYTHING back (no half reward).
  const day = elig.day;
  const isLastDay = day === config.totalDays;
  let result;
  try {
    result = await mongoose.connection.transaction(async (dbSession) => {
      const claimedAt = clock.now();
      const nextClaimAt = new Date(claimedAt.getTime() + config.claimIntervalHours * 3600000);
      const windowEndsAt = isLastDay ? null : new Date(nextClaimAt.getTime() + config.claimWindowHours * 3600000);

      // a. Conditional update: only moves forward if nobody else did it first.
      const advanced = await StreakCycle.findOneAndUpdate(
        { _id: cycle._id, status: 'ACTIVE', lastClaimedDay: day - 1 },
        {
          $set: {
            lastClaimedDay: day,
            lastClaimAt: claimedAt,
            nextClaimAt,
            windowEndsAt,
            status: isLastDay ? 'COMPLETED' : 'ACTIVE',
            endedAt: isLastDay ? claimedAt : null,
          },
        },
        { returnDocument: 'after', session: dbSession }
      );
      if (!advanced) throw new AppError('DUPLICATE_CLAIM', {}, 'cycle already advanced by another request');

      // b. Amount/type come from the DB reward row - never from the request.
      const reward = await rewardService.getRewardForDay(day, dbSession);

      // c. Wallet credit ($inc)  d. ledger row  e. claim row (unique index = last safety net)
      const credit = await walletService.credit(user._id, reward.currency, reward.amount, dbSession);
      const tx = await transactionService.createTransaction(
        {
          userId: user._id,
          rewardType: reward.rewardType,
          currency: reward.currency,
          amount: reward.amount,
          streakDay: day,
          balanceBefore: credit.balanceBefore,
          balanceAfter: credit.balanceAfter,
        },
        dbSession
      );
      await StreakClaim.create(
        [{
          claimId: `CLM-${crypto.randomUUID()}`,
          userId: user._id,
          cycleId: cycle._id,
          day,
          rewardId: reward._id,
          rewardSnapshot: { rewardType: reward.rewardType, currency: reward.currency, amount: reward.amount, title: reward.title },
          claimedAt,
          transactionId: tx.transactionId,
        }],
        { session: dbSession }
      );

      // f. Confirm the session and save the response (idempotent replays).
      const out = {
        success: true,
        idempotent: false,
        day,
        reward: rewardService.toRewardDto(reward),
        balanceAfter: credit.balanceAfter,
        balances: credit.balances,
        transactionId: tx.transactionId,
        referenceId: tx.referenceId,
        claimedAt: claimedAt.toISOString(),
        nextClaimAt: nextClaimAt.toISOString(),
        cycleCompleted: isLastDay,
      };
      await ClaimSession.updateOne(
        { _id: session._id, status: 'PENDING' },
        { $set: { status: 'CONFIRMED', result: out } },
        { session: dbSession }
      );
      return out;
    });
  } catch (err) {
    // Lost a race with a concurrent confirm of the SAME token: return its saved result.
    if (err.isAppError ? err.code === 'DUPLICATE_CLAIM' : err.code === 11000) {
      const fresh = await ClaimSession.findById(session._id);
      if (fresh?.status === 'CONFIRMED' && fresh.result) {
        await audit.log('DUPLICATE_CLAIM', user._id, { step: 'confirm', day, race: true }, req);
        return { ...fresh.result, idempotent: true };
      }
      await audit.log('DUPLICATE_CLAIM', user._id, { step: 'confirm', day, race: true }, req);
      throw new AppError('ALREADY_CLAIMED');
    }
    throw err;
  }

  await audit.log('STREAK_CLAIM_SUCCESS', user._id, { day, transactionId: result.transactionId, amount: result.reward.amount, currency: result.reward.currency }, req);
  return result;
}

/* ---------------------------------- history ---------------------------------- */

async function getHistory(userId, page = 1, limit = 20) {
  const filter = { userId };
  const [rows, total] = await Promise.all([
    StreakClaim.find(filter).sort({ claimedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    StreakClaim.countDocuments(filter),
  ]);
  return {
    success: true,
    page,
    limit,
    total,
    items: rows.map((c) => ({
      claimId: c.claimId,
      cycleId: String(c.cycleId),
      day: c.day,
      reward: c.rewardSnapshot,
      status: c.status,
      claimedAt: c.claimedAt,
      transactionId: c.transactionId,
    })),
  };
}

module.exports = {
  getOrCreateActiveCycle,
  checkMissedDay,
  resetStreak,
  calculateCurrentDay,
  checkEligibility,
  buildCardStates,
  getStreakStatus,
  getLightStatus,
  initiateClaim,
  confirmClaim,
  getHistory,
};
