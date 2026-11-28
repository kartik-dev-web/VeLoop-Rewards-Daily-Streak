const dns = require('dns');
const mongoose = require('mongoose');
const { env } = require('./env');

const isSrvDnsError = (err) => err && err.syscall === 'querySrv';

async function connect(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    // Small pool + fast failure: friendly to serverless hosts (many short-lived instances) and
    // to Atlas connection limits. Override with MONGO_MAX_POOL_SIZE if needed.
    maxPoolSize: Number(process.env.MONGO_MAX_POOL_SIZE) || 10,
    serverSelectionTimeoutMS: 10000,
  });
}

/**
 * Connects to MongoDB. Some local setups (VPN/DNS proxies on 127.0.0.1) refuse the SRV
 * lookup that mongodb+srv:// URIs need. If that happens we retry once using public DNS.
 * Hosted environments (Render/Railway) resolve normally and never hit the fallback.
 */
async function connectDB(uri = env.MONGO_URI) {
  try {
    await connect(uri);
  } catch (err) {
    if (!isSrvDnsError(err)) throw err;
    console.warn('SRV lookup failed with the system DNS; retrying with public DNS (8.8.8.8, 1.1.1.1).');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await connect(uri);
  }
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  return mongoose.connection;
}

module.exports = { connectDB };
