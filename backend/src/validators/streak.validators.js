const { z } = require('zod');

// initiate: the body is ignored entirely (the backend works out the day itself).
// z.object({}) strips every unknown key, so a fake { day, reward, streak, userId } never arrives.
const initiateSchema = z.object({});

const confirmSchema = z.object({
  claimToken: z.string().uuid(),
});

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

module.exports = { initiateSchema, confirmSchema, pageQuery };
