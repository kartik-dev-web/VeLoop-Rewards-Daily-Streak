const router = require('express').Router();
const ctrl = require('../controllers/streak.controller');
const { requireAuth } = require('../middleware/requireAuth');
const { validate } = require('../middleware/validate');
const { claimLimiter } = require('../middleware/rateLimiters');
const { initiateSchema, confirmSchema } = require('../validators/streak.validators');

// Every Daily Streak route is protected.
router.use(requireAuth);

router.get('/', ctrl.getStreak);
router.get('/status', ctrl.getStatus);
router.get('/history', ctrl.getHistory);
router.post('/claim/initiate', claimLimiter, validate(initiateSchema), ctrl.initiateClaim);
router.post('/claim/confirm', claimLimiter, validate(confirmSchema), ctrl.confirmClaim);

module.exports = router;
