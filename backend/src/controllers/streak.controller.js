const streakService = require('../services/streak.service');
const { asyncHandler } = require('../utils/helpers');
const { pageQuery } = require('../validators/streak.validators');

// NOTE: the user ALWAYS comes from req.user (set by requireAuth from the JWT).

const getStreak = asyncHandler(async (req, res) => {
  res.json(await streakService.getStreakStatus(req.user, req));
});

const getStatus = asyncHandler(async (req, res) => {
  res.json(await streakService.getLightStatus(req.user, req));
});

const initiateClaim = asyncHandler(async (req, res) => {
  res.json(await streakService.initiateClaim(req.user, req));
});

const confirmClaim = asyncHandler(async (req, res) => {
  res.json(await streakService.confirmClaim(req.user, req.body.claimToken, req));
});

const getHistory = asyncHandler(async (req, res) => {
  const { page } = pageQuery.parse(req.query);
  res.json(await streakService.getHistory(req.user._id, page));
});

module.exports = { getStreak, getStatus, initiateClaim, confirmClaim, getHistory };
