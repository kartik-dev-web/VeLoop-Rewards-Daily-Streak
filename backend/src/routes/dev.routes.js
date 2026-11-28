const router = require('express').Router();
const { z } = require('zod');
const clock = require('../utils/clock');
const { validate } = require('../middleware/validate');

/**
 * DEV ONLY. app.js mounts this router only when NODE_ENV !== 'production', and
 * clock.js ignores the offset in production as a second layer of protection.
 */
router.post('/time-travel', validate(z.object({ hours: z.number().finite().min(-8760).max(8760) })), (req, res) => {
  clock.addOffset(req.body.hours);
  res.json({ success: true, offsetHours: clock.getOffsetHours(), serverTime: clock.now() });
});

router.post('/time-reset', (req, res) => {
  clock.resetOffset();
  res.json({ success: true, offsetHours: 0, serverTime: clock.now() });
});

router.get('/time', (req, res) => {
  res.json({ success: true, offsetHours: clock.getOffsetHours(), serverTime: clock.now() });
});

module.exports = router;
