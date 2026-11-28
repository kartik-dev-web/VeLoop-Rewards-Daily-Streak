const mongoose = require('mongoose');
const {
  startDb, stopDb, setCpaMinSeconds, newUser, api, streak, initiate, confirm, claim, waitForNextDay, resetClock, clock,
} = require('./helpers');
const StreakCycle = require('../models/StreakCycle');
const StreakClaim = require('../models/StreakClaim');
const StreakReward = require('../models/StreakReward');
const StreakConfig = require('../models/StreakConfig');
const WalletTransaction = require('../models/WalletTransaction');
const Wallet = require('../models/Wallet');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');

beforeAll(startDb);
afterAll(stopDb);
afterEach(resetClock);

const wallet = async (u) => (await Wallet.findOne({ userId: u.id }).lean()).balances;
const card = (body, day) => body.rewards.find((r) => r.day === day);

describe('page state (GET /api/daily-streak)', () => {
  test('new user: Day 1 available, Days 2-7 locked, stats and ultimate reward from the DB', async () => {
    const u = await newUser();
    const res = await streak(u);
    expect(res.status).toBe(200);
    expect(res.body.serverTime).toBeTruthy();
    expect(res.body.streak).toMatchObject({ currentStreak: 0, currentDay: 1, checkedIn: 0, totalRewards: 7, canClaim: true, wasReset: false });
    expect(card(res.body, 1)).toMatchObject({ status: 'AVAILABLE', isToday: true });
    for (let d = 2; d <= 7; d += 1) expect(card(res.body, d)).toMatchObject({ status: 'LOCKED', isToday: false });
    expect(res.body.stats.nextReward).toMatchObject({ amount: 5, currency: 'VES' });
    expect(res.body.ultimateReward).toMatchObject({ day: 7, amount: 5, currency: 'INR', assetType: 'crown' });
    expect(res.body.rewards.map((r) => r.reward.amount)).toEqual([5, 10, 15, 1, 2, 30, 5]);
  });

  test('requires authentication (no token / fake token => 401)', async () => {
    expect((await api.get(null, '/api/daily-streak')).status).toBe(401);
    const bad = await api.get({ auth: { Authorization: 'Bearer not.a.real.token' } }, '/api/daily-streak');
    expect(bad.status).toBe(401);
    expect(bad.body.code).toBe('UNAUTHORIZED');
    expect((await initiate(null)).status).toBe(401);
  });

  test('each user only ever sees their own streak', async () => {
    const a = await newUser('a');
    const b = await newUser('b');
    await claim(a);
    expect((await streak(a)).body.streak.checkedIn).toBe(1);
    expect((await streak(b)).body.streak.checkedIn).toBe(0);
  });

  test('light status endpoint', async () => {
    const u = await newUser();
    const res = await api.get(u, '/api/daily-streak/status');
    expect(res.body).toMatchObject({ currentDay: 1, todayStatus: 'AVAILABLE', canClaim: true });
  });
});

describe('normal claim flow', () => {
  test('initiate gives nothing; confirm credits the wallet, ledger and claim row', async () => {
    const u = await newUser();
    const i = await initiate(u);
    expect(i.status).toBe(200);
    expect(i.body).toMatchObject({ day: 1, minAdSeconds: 0 });
    expect(i.body.claimToken).toBeTruthy();
    expect(await wallet(u)).toMatchObject({ VES: 0 }); // nothing granted yet

    const c = await confirm(u, i.body.claimToken);
    expect(c.status).toBe(200);
    expect(c.body).toMatchObject({ success: true, idempotent: false, day: 1, balanceAfter: 5 });
    expect(c.body.reward).toMatchObject({ amount: 5, currency: 'VES' });
    expect(await wallet(u)).toMatchObject({ VES: 5 });

    // Traceable: claim -> reward -> wallet transaction -> balance.
    const claimRow = await StreakClaim.findOne({ userId: u.id, day: 1 }).lean();
    const tx = await WalletTransaction.findOne({ transactionId: claimRow.transactionId }).lean();
    expect(tx).toMatchObject({ type: 'CREDIT', amount: 5, currency: 'VES', source: 'DAILY_STREAK', streakDay: 1, balanceBefore: 0, balanceAfter: 5, status: 'SUCCESS' });
    expect(tx.referenceId).toMatch(/^STREAK-[0-9A-F]{8}$/);
    expect(claimRow.rewardSnapshot).toMatchObject({ amount: 5, currency: 'VES' });
  });

  test('after claiming: Day 1 CLAIMED, Day 2 LOCKED with a server nextClaimAt, wallet updated; survives "refresh"', async () => {
    const u = await newUser();
    await claim(u);
    for (let n = 0; n < 2; n += 1) {
      // Calling GET again simulates refresh / second tab / logout-login: state comes from MongoDB.
      const res = await streak(u);
      expect(card(res.body, 1).status).toBe('CLAIMED');
      expect(card(res.body, 2)).toMatchObject({ status: 'LOCKED', isToday: true });
      expect(new Date(card(res.body, 2).nextClaimAt).getTime()).toBeGreaterThan(new Date(res.body.serverTime).getTime());
      expect(res.body.streak).toMatchObject({ currentStreak: 1, currentDay: 2, checkedIn: 1, canClaim: false });
      expect(res.body.wallet.VES).toBe(5);
      expect(res.body.stats.nextReward).toMatchObject({ amount: 10 });
    }
    const hist = await api.get(u, '/api/daily-streak/history');
    expect(hist.body.total).toBe(1);
    expect(hist.body.items[0]).toMatchObject({ day: 1 });
  });

  test('reward amounts come from the database, not from code', async () => {
    const u = await newUser();
    await StreakReward.updateOne({ day: 1 }, { $set: { amount: 7 } });
    try {
      const res = await claim(u);
      expect(res.body.reward.amount).toBe(7);
      expect((await wallet(u)).VES).toBe(7);
    } finally {
      await StreakReward.updateOne({ day: 1 }, { $set: { amount: 5 } });
    }
  });
});

describe('locked days and server time', () => {
  test('cannot claim Day 2 right after Day 1 (STILL_LOCKED + nextClaimAt)', async () => {
    const u = await newUser();
    await claim(u);
    const res = await initiate(u);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, code: 'STILL_LOCKED', message: 'Your next reward is not available yet.' });
    expect(res.body.nextClaimAt).toBeTruthy();
  });

  test('only SERVER time unlocks the next day (client clock is irrelevant)', async () => {
    const u = await newUser();
    await claim(u);
    expect((await initiate(u)).status).toBe(400);
    // The client's clock never reaches the server. Only the server clock moves things.
    clock.addOffset(23);
    expect((await initiate(u)).body.code).toBe('STILL_LOCKED');
    clock.addOffset(1.1);
    const res = await claim(u);
    expect(res.status).toBe(200);
    expect(res.body.day).toBe(2);
  });
});

describe('cheat attempts', () => {
  test('fake day / reward / streak / userId in the body are ignored', async () => {
    const victim = await newUser('victim');
    const u = await newUser('cheater');
    const fake = { day: 7, reward: 1000000, amount: 1000000, currency: 'INR', streak: 7, userId: victim.id };

    const i = await initiate(u, fake);
    expect(i.status).toBe(200);
    expect(i.body.day).toBe(1); // not 7

    const c = await confirm(u, i.body.claimToken, fake);
    expect(c.status).toBe(200);
    expect(c.body.day).toBe(1);
    expect(c.body.reward.amount).toBe(5);
    expect(await wallet(u)).toMatchObject({ VES: 5, GIFT_INR: 0 });
    expect(await wallet(victim)).toMatchObject({ VES: 0 });
    expect(await StreakClaim.countDocuments({ userId: victim.id })).toBe(0);
    expect((await streak(u)).body.streak.currentStreak).toBe(1);
  });

  test('cannot jump straight to Day 7 (only one day can ever be due)', async () => {
    const u = await newUser();
    const first = await claim(u);
    expect(first.body.day).toBe(1);
    const jump = await initiate(u, { day: 7 });
    expect(jump.status).toBe(400); // Day 2 is locked; Day 7 is not even considered
    expect(await StreakClaim.countDocuments({ userId: u.id })).toBe(1);
  });

  test("another user's claim token is rejected, and cannot be used to credit anyone", async () => {
    const a = await newUser('a');
    const b = await newUser('b');
    const i = await initiate(a);
    const stolen = await confirm(b, i.body.claimToken);
    expect(stolen.status).toBe(400);
    expect(stolen.body.code).toBe('INVALID_CLAIM');
    expect(await wallet(b)).toMatchObject({ VES: 0 });
    expect(await wallet(a)).toMatchObject({ VES: 0 });
    // ...and the attempt is recorded for investigators (spec section 64: INVALID_CLAIM)
    expect(await AuditLog.countDocuments({ userId: b.id, event: 'INVALID_CLAIM' })).toBe(1);
  });

  test('malformed / unknown tokens are rejected with friendly errors', async () => {
    const u = await newUser();
    const bad = await confirm(u, 'not-a-uuid');
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('VALIDATION_ERROR');
    const unknown = await confirm(u, '11111111-1111-4111-8111-111111111111');
    expect(unknown.status).toBe(400);
    expect(unknown.body.code).toBe('INVALID_CLAIM');
    expect(JSON.stringify(unknown.body)).not.toMatch(/Mongo|Cast|stack/i);
  });

  test('blocked accounts cannot claim', async () => {
    const u = await newUser();
    await User.updateOne({ _id: u.id }, { $set: { status: 'BLOCKED' } });
    const res = await initiate(u);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_BLOCKED');
  });

  test('skipping the ad (confirm too early) is rejected by the server', async () => {
    await setCpaMinSeconds(5);
    try {
      const u = await newUser();
      const i = await initiate(u);
      const early = await confirm(u, i.body.claimToken);
      expect(early.status).toBe(400);
      expect(early.body.code).toBe('INVALID_CLAIM');
      expect(early.body.retryAfterSeconds).toBeGreaterThan(0);
      expect(await wallet(u)).toMatchObject({ VES: 0 });
      clock.addOffset(10 / 3600); // 10s of SERVER time passes
      expect((await confirm(u, i.body.claimToken)).status).toBe(200);
    } finally {
      await setCpaMinSeconds(0);
    }
  });
});

describe('duplicates, idempotency and concurrency', () => {
  test('initiating twice reuses the same pending session', async () => {
    const u = await newUser();
    const a = await initiate(u);
    const b = await initiate(u);
    expect(b.body.claimToken).toBe(a.body.claimToken);
  });

  test('same confirm sent twice: reward granted ONCE, second call replays the saved result', async () => {
    const u = await newUser();
    const i = await initiate(u);
    const first = await confirm(u, i.body.claimToken);
    const second = await confirm(u, i.body.claimToken);
    expect(first.body.idempotent).toBe(false);
    expect(second.status).toBe(200);
    expect(second.body.idempotent).toBe(true);
    expect(second.body.transactionId).toBe(first.body.transactionId);
    expect(await wallet(u)).toMatchObject({ VES: 5 });
    expect(await WalletTransaction.countDocuments({ userId: u.id })).toBe(1);
    expect(await StreakClaim.countDocuments({ userId: u.id })).toBe(1);
  });

  test('claiming the same day again is rejected (ALREADY_CLAIMED / STILL_LOCKED), no extra reward', async () => {
    const u = await newUser();
    await claim(u);
    const again = await initiate(u);
    expect(again.status).toBeGreaterThanOrEqual(400);
    expect(await wallet(u)).toMatchObject({ VES: 5 });
  });

  test('two simultaneous confirms of the same token: +5 once, not +10', async () => {
    const u = await newUser();
    const i = await initiate(u);
    const [r1, r2] = await Promise.all([confirm(u, i.body.claimToken), confirm(u, i.body.claimToken)]);
    expect([r1.status, r2.status].every((s) => s === 200 || s === 409)).toBe(true);
    expect(await wallet(u)).toMatchObject({ VES: 5 });
    expect(await StreakClaim.countDocuments({ userId: u.id })).toBe(1);
    expect(await WalletTransaction.countDocuments({ userId: u.id })).toBe(1);
    // exactly one of them actually performed the claim
    const real = [r1, r2].filter((r) => r.status === 200 && r.body.idempotent === false);
    expect(real).toHaveLength(1);
  });

  test('two simultaneous full flows (initiate+confirm x2): still only one reward', async () => {
    const u = await newUser();
    const [i1, i2] = await Promise.all([initiate(u), initiate(u)]);
    const [r1, r2] = await Promise.all([confirm(u, i1.body.claimToken), confirm(u, i2.body.claimToken)]);
    expect([r1.status, r2.status].every((s) => s === 200 || s === 409 || s === 400)).toBe(true);
    expect(await wallet(u)).toMatchObject({ VES: 5 });
    expect(await StreakClaim.countDocuments({ userId: u.id })).toBe(1);
  });

  test('a second tab cannot claim what the first tab already claimed', async () => {
    const u = await newUser();
    const tabA = await initiate(u);
    await confirm(u, tabA.body.claimToken); // tab A claims
    const tabB = await initiate(u); // tab B still thinks Day 1 is open
    expect(tabB.status).toBe(400);
    expect(await wallet(u)).toMatchObject({ VES: 5 });
  });

  test('database refuses a duplicate claim row even if the service were bypassed', async () => {
    const u = await newUser();
    await claim(u);
    const row = await StreakClaim.findOne({ userId: u.id }).lean();
    const { _id, claimId, ...rest } = row; // eslint-disable-line no-unused-vars
    await expect(StreakClaim.create({ ...rest, claimId: 'CLM-DUP' })).rejects.toMatchObject({ code: 11000 });
  });

  test('only one ACTIVE cycle per user (partial unique index)', async () => {
    const u = await newUser();
    await streak(u);
    const c = await StreakCycle.findOne({ userId: u.id }).lean();
    await expect(StreakCycle.create({ userId: u.id, cycleNumber: 99, startedAt: new Date() })).rejects.toMatchObject({ code: 11000 });
    expect(c.status).toBe('ACTIVE');
  });
});

describe('missed day and reset', () => {
  test('missing the window resets the streak to Day 1 (decided by the backend)', async () => {
    const u = await newUser();
    await claim(u); // Day 1
    waitForNextDay();
    await claim(u); // Day 2
    expect((await streak(u)).body.streak.currentStreak).toBe(2);

    clock.addOffset(24 + 24 + 1); // Day 3 opens +24h, closes +48h: skip past it
    const res = await streak(u);
    expect(res.body.streak).toMatchObject({ currentStreak: 0, currentDay: 1, checkedIn: 0, wasReset: true, missedDay: 3, canClaim: true });
    expect(card(res.body, 1)).toMatchObject({ status: 'AVAILABLE', isToday: true });
    expect(card(res.body, 2).status).toBe('LOCKED');
    expect(res.body.wallet.VES).toBe(15); // earned rewards are kept

    const cycles = await StreakCycle.find({ userId: u.id }).sort({ cycleNumber: 1 }).lean();
    expect(cycles.map((c) => c.status)).toEqual(['BROKEN', 'ACTIVE']);
    expect(await AuditLog.countDocuments({ userId: u.id, event: 'STREAK_RESET' })).toBe(1);

    // The reset banner persists until the first claim of the new cycle.
    expect((await streak(u)).body.streak.wasReset).toBe(true);
    const day1 = await claim(u);
    expect(day1.body.day).toBe(1);
    expect((await streak(u)).body.streak.wasReset).toBe(false);
  });

  test('claiming after a missed window tells the user the streak was reset instead of granting Day 3', async () => {
    const u = await newUser();
    await claim(u);
    waitForNextDay();
    await claim(u);
    clock.addOffset(49);
    const res = await initiate(u);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('STREAK_RESET');
    expect(res.body.message).toBe('Your streak has been reset. Start again from Day 1.');
    expect(await wallet(u)).toMatchObject({ VES: 15 });
    // Next attempt starts again from Day 1.
    expect((await initiate(u)).body.day).toBe(1);
  });

  test('closing the browser alone never resets the streak (reset is server-rule based)', async () => {
    const u = await newUser();
    await claim(u);
    // user "goes away" but returns inside the window
    clock.addOffset(30);
    const res = await streak(u);
    expect(res.body.streak).toMatchObject({ currentStreak: 1, currentDay: 2, wasReset: false });
    expect(card(res.body, 2).status).toBe('AVAILABLE');
  });
});

describe('full 7-day cycle', () => {
  test('claims days 1-7 in order, credits VEs and gift-card value, completes the cycle, then starts a new one', async () => {
    const u = await newUser();
    const days = [];
    for (let d = 1; d <= 7; d += 1) {
      if (d > 1) waitForNextDay();
      const res = await claim(u);
      expect(res.status).toBe(200);
      days.push(res.body.day);
      if (d === 7) expect(res.body.cycleCompleted).toBe(true);
    }
    expect(days).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(await wallet(u)).toMatchObject({ VES: 5 + 10 + 15 + 30, GIFT_INR: 1 + 2 + 5 });
    expect(await WalletTransaction.countDocuments({ userId: u.id })).toBe(7);

    const after = await streak(u);
    expect(after.body.streak).toMatchObject({ checkedIn: 0, currentDay: 1, wasReset: false, canClaim: false });
    expect(card(after.body, 1)).toMatchObject({ status: 'LOCKED', isToday: true });
    const cycles = await StreakCycle.find({ userId: u.id }).sort({ cycleNumber: 1 }).lean();
    expect(cycles.map((c) => c.status)).toEqual(['COMPLETED', 'ACTIVE']);

    waitForNextDay();
    expect((await streak(u)).body.rewards[0].status).toBe('AVAILABLE');
  });

  test('after Day 7 the page shows the NEW cycle: Day 1 locked with a countdown, not the completed week', async () => {
    const u = await newUser();
    let day7;
    for (let d = 1; d <= 7; d += 1) {
      if (d > 1) waitForNextDay();
      day7 = await claim(u);
    }

    const { body } = await streak(u);
    // Nothing from the finished week is shown as CLAIMED - every card belongs to the new cycle.
    expect(body.rewards.map((r) => r.status)).toEqual(Array(7).fill('LOCKED'));
    expect(body.streak).toMatchObject({ cycleNumber: 2, currentStreak: 0, checkedIn: 0, currentDay: 1 });
    expect(body.ultimateReward.status).toBe('LOCKED');

    // Day 1 opens exactly one normal interval after the Day 7 claim, and the card carries the countdown target.
    const expectedOpen = new Date(new Date(day7.body.claimedAt).getTime() + 24 * 3600000).toISOString();
    expect(body.streak.nextClaimAt).toBe(expectedOpen);
    expect(new Date(card(body, 1).nextClaimAt).toISOString()).toBe(expectedOpen);

    // Trying early is refused with the same countdown target.
    const early = await initiate(u);
    expect(early.body).toMatchObject({ code: 'STILL_LOCKED', nextClaimAt: expectedOpen });
  });
});

describe('timing comes from the config document', () => {
  const setTiming = (claimIntervalHours, claimWindowHours) =>
    StreakConfig.updateOne({ key: 'DAILY_STREAK' }, { $set: { claimIntervalHours, claimWindowHours } });
  afterEach(() => setTiming(24, 24));

  test('changing claimIntervalHours / claimWindowHours changes the rule without code changes', async () => {
    await setTiming(1, 2); // next day opens after 1h, missed 2h after that
    const u = await newUser();
    await claim(u); // Day 1

    clock.addOffset(0.5);
    expect(card((await streak(u)).body, 2).status).toBe('LOCKED');

    clock.addOffset(1); // 1.5h after the claim: open
    expect(card((await streak(u)).body, 2).status).toBe('AVAILABLE');

    clock.addOffset(1.6); // 3.1h after the claim: past the 1h + 2h window
    const res = await streak(u);
    expect(res.body.streak).toMatchObject({ currentDay: 1, wasReset: true, missedDay: 2 });
  });
});

describe('error format', () => {
  test('unknown routes and bad JSON use the standard format without internals', async () => {
    const res = await api.get(null, '/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, code: 'NOT_FOUND' });
    const u = await newUser();
    const bad = await api.post(u, '/api/daily-streak/claim/confirm', undefined).set('Content-Type', 'application/json').send('{bad json');
    expect(bad.status).toBe(400);
    expect(bad.body.success).toBe(false);
  });

  test('wallet endpoints are protected and report balances', async () => {
    expect((await api.get(null, '/api/wallet')).status).toBe(401);
    const u = await newUser();
    await claim(u);
    const w = await api.get(u, '/api/wallet');
    expect(w.body.balances).toMatchObject({ VES: 5 });
    const t = await api.get(u, '/api/wallet/transactions');
    expect(t.body.total).toBe(1);
  });
});

afterAll(() => mongoose.connection.close());
