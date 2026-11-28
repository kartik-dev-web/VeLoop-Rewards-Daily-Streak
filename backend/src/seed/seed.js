/**
 * Seeds reward configuration and two demo users. Safe to run repeatedly (upserts).
 * Usage: npm run seed
 */
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { assertEnv } = require('../config/env');
const { connectDB } = require('../config/db');
const StreakConfig = require('../models/StreakConfig');
const StreakReward = require('../models/StreakReward');
const User = require('../models/User');
const Wallet = require('../models/Wallet');

const REWARDS = [
  { day: 1, rewardType: 'VES', currency: 'VES', amount: 5, title: 'Daily Reward', subtitle: '5 VEs', assetType: 'coin', badge: null },
  { day: 2, rewardType: 'VES', currency: 'VES', amount: 10, title: 'Daily Reward', subtitle: '10 VEs', assetType: 'coin', badge: null },
  { day: 3, rewardType: 'VES', currency: 'VES', amount: 15, title: 'Daily Reward', subtitle: '15 VEs', assetType: 'coin', badge: null },
  { day: 4, rewardType: 'GIFT_CARD', currency: 'INR', amount: 1, title: 'Daily Reward', subtitle: 'Amazon Gift Card', assetType: 'gift-box', badge: null, metadata: { brand: 'Amazon' } },
  { day: 5, rewardType: 'GIFT_CARD', currency: 'INR', amount: 2, title: 'Daily Reward', subtitle: 'Amazon Gift Card', assetType: 'amazon-card', badge: 'Gift Card', metadata: { brand: 'Amazon' } },
  { day: 6, rewardType: 'VES', currency: 'VES', amount: 30, title: 'Daily Reward', subtitle: '30 VEs', assetType: 'coin', badge: 'Coin' },
  { day: 7, rewardType: 'GIFT_CARD', currency: 'INR', amount: 5, title: 'Ultimate Reward', subtitle: 'Amazon Gift Card', assetType: 'crown', badge: 'VIP', metadata: { brand: 'Amazon', isUltimate: true } },
];

// Demo credentials are for local/dev use only. Override via env if you like.
const DEMO_USERS = [
  { name: 'Demo User', email: 'demo@veloop.test', password: process.env.DEMO_PASSWORD || 'Demo@12345', ves: 120 },
  { name: 'Second User', email: 'demo2@veloop.test', password: process.env.DEMO_PASSWORD || 'Demo@12345', ves: 0 },
];

async function seedCore() {
  await StreakConfig.updateOne(
    { key: 'DAILY_STREAK' },
    { $setOnInsert: { key: 'DAILY_STREAK', totalDays: 7, claimIntervalHours: 24, claimWindowHours: 24, cpaMinSeconds: 5 } },
    { upsert: true }
  );

  for (const r of REWARDS) {
    await StreakReward.updateOne({ day: r.day }, { $set: { ...r, active: true } }, { upsert: true });
  }

}

async function seedDemoUsers() {
  for (const u of DEMO_USERS) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      user = await User.create({
        name: u.name,
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, 10),
      });
    }
    await Wallet.updateOne(
      { userId: user._id },
      { $setOnInsert: { userId: user._id, balances: { VES: u.ves, GIFT_INR: 0 } } },
      { upsert: true }
    );
  }

}

async function seed() {
  assertEnv();
  await connectDB();
  await seedCore();
  await seedDemoUsers();
  console.log(`Seeded config, ${REWARDS.length} rewards and ${DEMO_USERS.length} demo users.`);
  console.log(`Demo login: ${DEMO_USERS[0].email} (see DEMO_PASSWORD / seed.js)`);
  await mongoose.disconnect();
}

if (require.main === module) {
  seed().catch(async (err) => {
    console.error('Seed failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}

module.exports = { seedCore, seedDemoUsers, REWARDS };
