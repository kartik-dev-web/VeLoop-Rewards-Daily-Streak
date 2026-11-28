const { env, assertEnv } = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');

async function start() {
  assertEnv();
  await connectDB();
  app.listen(env.PORT, () => console.log(`API listening on :${env.PORT} (${env.NODE_ENV})`));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
