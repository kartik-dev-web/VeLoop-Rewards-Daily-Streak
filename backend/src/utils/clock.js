const { env } = require('../config/env');

/**
 * Single source of server time. Use clock.now() everywhere instead of new Date()
 * so streak decisions can never depend on the client's clock.
 *
 * Outside production, a dev-only offset (set via POST /api/dev/time-travel) lets us
 * test missed-day / reset scenarios without waiting real days. In production the
 * offset is always 0.
 */
let offsetMs = 0;

function now() {
  return new Date(Date.now() + (env.isProduction ? 0 : offsetMs));
}

function setOffset(hours) {
  if (env.isProduction) return 0;
  offsetMs = Number(hours) * 60 * 60 * 1000;
  return offsetMs;
}

function addOffset(hours) {
  return setOffset(offsetMs / 3600000 + Number(hours));
}

function resetOffset() {
  offsetMs = 0;
}

function getOffsetHours() {
  return env.isProduction ? 0 : offsetMs / 3600000;
}

function addHours(date, hours) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

module.exports = { now, setOffset, addOffset, resetOffset, getOffsetHours, addHours };
