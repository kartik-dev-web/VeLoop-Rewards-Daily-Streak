const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const { env } = require('./config/env');
const clock = require('./utils/clock');
const { errorHandler, notFound } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1); // correct client IPs behind Render/Railway
app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGINS, credentials: true })); // only the configured frontend origin(s)
app.use(express.json({ limit: '10kb' }));
if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

app.get('/api/health', (req, res) => res.json({ success: true, serverTime: clock.now() }));

// Friendly landing response so opening the bare API address does not look like an error.
const welcome = (req, res) =>
  res.json({
    success: true,
    name: 'VELoop Daily Streak API',
    status: 'running',
    health: '/api/health',
    docs: 'See API_DOCUMENTATION.md in the repository. All endpoints are under /api and (except health, register and login) need a login token.',
  });
app.get('/', welcome);
app.get('/api', welcome);

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/daily-streak', require('./routes/streak.routes'));
app.use('/api/wallet', require('./routes/wallet.routes'));

// Time-travel only exists outside production.
if (!env.isProduction) app.use('/api/dev', require('./routes/dev.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
