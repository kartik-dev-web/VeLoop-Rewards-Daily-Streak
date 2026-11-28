const crypto = require('crypto');
const WalletTransaction = require('../models/WalletTransaction');
const { generateRef } = require('../utils/helpers');

/** Writes one ledger row (inside the claim transaction). */
async function createTransaction(data, session) {
  const [tx] = await WalletTransaction.create(
    [
      {
        transactionId: `TXN-${crypto.randomUUID()}`,
        referenceId: generateRef('STREAK'),
        type: 'CREDIT',
        source: 'DAILY_STREAK',
        status: 'SUCCESS',
        ...data,
      },
    ],
    { session }
  );
  return tx;
}

async function listTransactions(userId, page = 1, limit = 20) {
  const filter = { userId };
  const [items, total] = await Promise.all([
    WalletTransaction.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-_id -__v') // internal Mongo fields are not part of the API
      .lean(),
    WalletTransaction.countDocuments(filter),
  ]);
  return { items, page, limit, total };
}

module.exports = { createTransaction, listTransactions };
