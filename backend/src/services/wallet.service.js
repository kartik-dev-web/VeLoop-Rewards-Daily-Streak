const Wallet = require('../models/Wallet');

const BALANCE_KEY = { VES: 'VES', INR: 'GIFT_INR' };

function balancesOf(wallet) {
  return { VES: wallet?.balances?.VES ?? 0, GIFT_INR: wallet?.balances?.GIFT_INR ?? 0 };
}

async function getWallet(userId) {
  const wallet = await Wallet.findOne({ userId }).lean();
  return balancesOf(wallet);
}

/**
 * Atomic credit using $inc (never "read, add in JS, save"). Must be called inside the
 * claim transaction (pass the mongoose session) so wallet + ledger + claim commit together.
 * Returns { balanceBefore, balanceAfter, balances } for the ledger.
 */
async function credit(userId, currency, amount, session) {
  const key = BALANCE_KEY[currency];
  if (!key) throw new Error(`Unsupported currency: ${currency}`);

  const wallet = await Wallet.findOneAndUpdate(
    { userId },
    { $inc: { [`balances.${key}`]: amount } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true, session }
  ).lean();

  const balanceAfter = wallet.balances[key];
  return { balanceBefore: balanceAfter - amount, balanceAfter, balances: balancesOf(wallet) };
}

module.exports = { getWallet, credit, balancesOf };
