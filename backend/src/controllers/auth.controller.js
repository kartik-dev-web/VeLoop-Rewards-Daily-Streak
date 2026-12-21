const authService = require('../services/auth.service');
const { asyncHandler } = require('../utils/helpers');

const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.register(req.body);
  res.status(201).json({ success: true, token, user });
});

const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);
  res.json({ success: true, token, user });
});

const google = asyncHandler(async (req, res) => {
  const { user, token } = await authService.loginWithGoogle(req.body);
  res.json({ success: true, token, user });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = { register, login, google, me };
