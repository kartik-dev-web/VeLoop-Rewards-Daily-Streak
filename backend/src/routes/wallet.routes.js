const router = require('express').Router();
const { requireAuth } = require('../middleware/requireAuth');
const { asyncHandler } = require('../utils/helpers');
const walletService = require('../services/wallet.service');
const transactionService = require('../services/transaction.service');
const { pageQuery } = require('../validators/streak.validators');

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ success: true, balances: await walletService.getWallet(req.user._id) });
  })
);

router.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const { page } = pageQuery.parse(req.query);
    res.json({ success: true, ...(await transactionService.listTransactions(req.user._id, page)) });
  })
);

module.exports = router;
