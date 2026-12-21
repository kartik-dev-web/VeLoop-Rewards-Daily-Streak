const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Required for email+password accounts. Accounts created through Google sign-in have none.
    passwordHash: {
      type: String,
      required() {
        return !this.googleId;
      },
      select: false,
    },
    // Google's stable account id ("sub"). Unique when present (sparse), never exposed to the client.
    googleId: { type: String, unique: true, sparse: true, select: false },
    // BLOCKED users fail the "is the account eligible?" claim check.
    status: { type: String, enum: ['ACTIVE', 'BLOCKED'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    delete ret.googleId;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
