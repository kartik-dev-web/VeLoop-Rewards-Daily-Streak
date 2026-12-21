const { z } = require('zod');

const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
});

// The Google ID token is a JWT (~1-2 KB). Anything wildly different is not one.
const googleSchema = z.object({ credential: z.string().trim().min(20).max(4096) });

module.exports = { registerSchema, loginSchema, googleSchema };
