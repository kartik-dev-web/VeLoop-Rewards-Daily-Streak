const mongoose = require('mongoose');

/**
 * One wallet per user (unique userId). Balances are only ever changed with an atomic
 * $inc inside a transaction (see wallet.service) - never "read, add in JS, save".
 */
const walletSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    balances: {
      VES: { type: Number, default: 0, min: 0 },
      // Gift-card value earned in rupees, kept separate from VEs.
      GIFT_INR: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Wallet', walletSchema);
