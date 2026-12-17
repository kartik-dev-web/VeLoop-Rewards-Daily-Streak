/**
 * Production / configuration safety. These load a FRESH copy of the app with different
 * environment variables (jest.isolateModules), so they do not need a database.
 */
const request = require('supertest');

function loadApp(envOverrides) {
  const saved = {};
  for (const [k, v] of Object.entries(envOverrides)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  let loaded;
  jest.isolateModules(() => {
    loaded = {
      app: require('../app'),
      clock: require('../utils/clock'),
      envModule: require('../config/env'),
    };
  });
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return loaded;
}

describe('production safety', () => {
  let logSpy;
  beforeEach(() => {
    logSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true); // silence morgan
  });
  afterEach(() => logSpy.mockRestore());

  test('the dev time-travel routes do not exist in production', async () => {
    const { app } = loadApp({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40) });
    for (const path of ['/api/dev/time-travel', '/api/dev/time-reset', '/api/dev/time']) {
      const res = await request(app).post(path).send({ hours: 48 });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    }
    expect((await request(app).get('/api/health')).status).toBe(200);
  });

  test.each([['VERCEL', '1'], ['RENDER', 'true'], ['RAILWAY_ENVIRONMENT', 'production']])(
    'a hosted runtime (%s) counts as production even if NODE_ENV was forgotten',
    async (hostVar, hostValue) => {
      // NODE_ENV is deliberately NOT "production": the platform variable alone must switch it on.
      const { app, clock, envModule } = loadApp({ NODE_ENV: 'development', JWT_SECRET: 'x'.repeat(40), [hostVar]: hostValue });
      expect(envModule.env.isProduction).toBe(true);
      expect((await request(app).post('/api/dev/time-travel').send({ hours: 48 })).status).toBe(404);
      expect(clock.setOffset(48)).toBe(0);
    }
  );

  test('the server clock ignores any time offset in production', () => {
    const { clock } = loadApp({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40) });
    expect(clock.setOffset(48)).toBe(0);
    expect(clock.addOffset(48)).toBe(0);
    expect(Math.abs(clock.now().getTime() - Date.now())).toBeLessThan(50);
  });

  test('production refuses to start with a missing or short JWT secret', () => {
    const { envModule } = loadApp({ NODE_ENV: 'production', MONGO_URI: 'mongodb://x/y', JWT_SECRET: 'short' });
    expect(() => envModule.assertEnv()).toThrow(/at least 32/);
    const ok = loadApp({ NODE_ENV: 'production', MONGO_URI: 'mongodb://x/y', JWT_SECRET: 'x'.repeat(40) });
    expect(() => ok.envModule.assertEnv()).not.toThrow();
    const none = loadApp({ NODE_ENV: 'production', MONGO_URI: '', JWT_SECRET: '' });
    expect(() => none.envModule.assertEnv()).toThrow(/MONGO_URI/);
  });

  test('CORS only allows the configured frontend origin(s)', async () => {
    const { app } = loadApp({ NODE_ENV: 'test', CLIENT_URL: 'https://app.example.com/, http://localhost:5173' });
    const allowed = await request(app).get('/api/health').set('Origin', 'https://app.example.com');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://app.example.com');
    const local = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(local.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const evil = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('security headers are set (helmet) and the JSON body size is limited', async () => {
    const { app } = loadApp({ NODE_ENV: 'test' });
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    const big = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(20000) });
    expect(big.status).toBe(413);
  });

  test('the bare API address and /api return a friendly welcome, not an error', async () => {
    const { app } = loadApp({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(40) });
    for (const path of ['/', '/api']) {
      const res = await request(app).get(path);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ success: true, status: 'running', health: '/api/health' });
    }
    // unknown paths are still a proper 404
    expect((await request(app).get('/nope')).status).toBe(404);
  });
});
