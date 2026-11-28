const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const app = require('../app');
const clock = require('../utils/clock');
const StreakConfig = require('../models/StreakConfig');
const { seedCore } = require('../seed/seed');

let replSet;

async function startDb() {
  // Transactions need a replica set, so even the in-memory test DB is one.
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  // runtimeAdapters: Jest's sandbox cannot do the driver's dynamic import('os'), which would
  // leave the connection handshake empty. Passing 'os' explicitly avoids that (tests only).
  await mongoose.connect(replSet.getUri(), { dbName: 'veloop_test', runtimeAdapters: { os: require('os') } });
  // Build indexes (unique constraints are part of what we are testing) and collections.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await seedCore();
  // Most tests do not want to wait for the demo-ad minimum time.
  await setCpaMinSeconds(0);
}

async function stopDb() {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
}

const setCpaMinSeconds = (n) => StreakConfig.updateOne({ key: 'DAILY_STREAK' }, { $set: { cpaMinSeconds: n } });

let counter = 0;
async function newUser(label = 'user') {
  counter += 1;
  const email = `${label}-${counter}-${Date.now()}@test.dev`;
  const res = await request(app).post('/api/auth/register').send({ name: label, email, password: 'Passw0rd!x' });
  const token = res.body.token;
  return { id: res.body.user._id, email, token, auth: { Authorization: `Bearer ${token}` } };
}

const api = {
  get: (u, path) => request(app).get(path).set(u?.auth || {}),
  post: (u, path, body = {}) => request(app).post(path).set(u?.auth || {}).send(body),
};

const streak = (u) => api.get(u, '/api/daily-streak');
const initiate = (u, body) => api.post(u, '/api/daily-streak/claim/initiate', body);
const confirm = (u, claimToken, extra = {}) => api.post(u, '/api/daily-streak/claim/confirm', { claimToken, ...extra });

/** Initiate + confirm. Returns the confirm response (or the initiate response if it failed). */
async function claim(u) {
  const i = await initiate(u);
  if (i.status !== 200) return i;
  return confirm(u, i.body.claimToken);
}

/** Moves SERVER time forward (dev-only clock offset) just past the next claim time. */
const waitForNextDay = () => clock.addOffset(24.1);

const resetClock = () => clock.resetOffset();

module.exports = { startDb, stopDb, setCpaMinSeconds, newUser, api, streak, initiate, confirm, claim, waitForNextDay, resetClock, clock, app };
