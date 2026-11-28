const mongoose = require('mongoose');

/** Ledger: a permanent record of every balance change. */
const walletTransactionSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['CREDIT', 'DEBIT'], required: true },
    rewardType: { type: String },
    currency: { type: String, enum: ['VES', 'INR'], required: true },
    amount: { type: Number, required: true },
    source: { type: String, required: true }, // e.g. DAILY_STREAK
    streakDay: { type: Number },
    referenceId: { type: String, required: true, unique: true }, // STREAK-XXXXXXXX
    balanceBefore: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    status: { type: String, enum: ['SUCCESS', 'FAILED'], default: 'SUCCESS' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

module.exports = mongoose.model('WalletTransaction', walletTransactionSchema);
