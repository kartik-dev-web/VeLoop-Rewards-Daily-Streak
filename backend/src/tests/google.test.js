// Google's network call is mocked; our own checks (audience, verified email, linking rules) run for real.
const mockVerifyIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })),
}));

const request = require('supertest');
const { startDb, stopDb, app } = require('./helpers');
const { env } = require('../config/env');
const User = require('../models/User');
const Wallet = require('../models/Wallet');

beforeAll(startDb);
afterAll(stopDb);

const CLIENT_ID = 'test-client-id.apps.googleusercontent.com';
const CREDENTIAL = 'x'.repeat(40); // shape-valid; the mock decides what it "contains"
let n = 0;
const profile = (over = {}) => ({
  sub: `google-sub-${++n}`,
  email: `g${n}-${Date.now()}@gmail.test`,
  email_verified: true,
  name: 'Gina Google',
  ...over,
});
const asGoogle = (payload) => mockVerifyIdToken.mockResolvedValue({ getPayload: () => payload });
const signIn = (credential = CREDENTIAL) => request(app).post('/api/auth/google').send({ credential });

beforeEach(() => {
  env.GOOGLE_CLIENT_ID = CLIENT_ID;
  mockVerifyIdToken.mockReset();
});

describe('Google sign-in', () => {
  test('a new Google user gets an account, a wallet and a JWT that works', async () => {
    const p = profile();
    asGoogle(p);
    const res = await signIn();
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ email: p.email, name: 'Gina Google', status: 'ACTIVE' });
    expect(res.body.user.googleId).toBeUndefined(); // never sent to the client
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(await Wallet.countDocuments({ userId: res.body.user._id })).toBe(1);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(p.email);
    const streak = await request(app).get('/api/daily-streak').set('Authorization', `Bearer ${res.body.token}`);
    expect(streak.status).toBe(200); // the whole product works for a Google user
  });

  test('our own client id is always required as the audience', async () => {
    asGoogle(profile());
    await signIn();
    expect(mockVerifyIdToken).toHaveBeenCalledWith({ idToken: CREDENTIAL, audience: CLIENT_ID });
  });

  test('signing in again returns the same account (no duplicates)', async () => {
    const p = profile();
    asGoogle(p);
    const a = await signIn();
    const b = await signIn();
    expect(b.body.user._id).toBe(a.body.user._id);
    expect(await User.countDocuments({ email: p.email })).toBe(1);
  });

  test('the email is stored lower-case', async () => {
    const p = profile({ email: `MiXeD-${Date.now()}@Gmail.Test` });
    asGoogle(p);
    const res = await signIn();
    expect(res.body.user.email).toBe(p.email.toLowerCase());
  });

  test('an existing email+password account is linked, and its password still works', async () => {
    const email = `linked-${Date.now()}@gmail.test`;
    // create the password account through the normal API
    const reg = await request(app).post('/api/auth/register').send({ name: 'Pat', email, password: 'Passw0rd!x' });
    expect(reg.status).toBe(201);

    asGoogle(profile({ email }));
    const g = await signIn();
    expect(g.status).toBe(200);
    expect(g.body.user._id).toBe(reg.body.user._id); // same account, not a second one
    expect(await User.countDocuments({ email })).toBe(1);
    expect(await Wallet.countDocuments({ userId: reg.body.user._id })).toBe(1);

    const pw = await request(app).post('/api/auth/login').send({ email, password: 'Passw0rd!x' });
    expect(pw.status).toBe(200);
  });

  test('an email already linked to one Google account cannot be taken over by another', async () => {
    const email = `owner-${Date.now()}@gmail.test`;
    asGoogle(profile({ email, sub: 'owner-sub' }));
    expect((await signIn()).status).toBe(200);

    asGoogle(profile({ email, sub: 'attacker-sub' }));
    const res = await signIn();
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('GOOGLE_AUTH_FAILED');
    expect(await User.countDocuments({ email })).toBe(1);
  });

  test('a Google address that is NOT verified is refused and creates nothing', async () => {
    const p = profile({ email_verified: false });
    asGoogle(p);
    const res = await signIn();
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('GOOGLE_AUTH_FAILED');
    expect(await User.countDocuments({ email: p.email })).toBe(0);
  });

  test('a token Google rejects (forged, expired or for another app) gives 401 and no details', async () => {
    mockVerifyIdToken.mockRejectedValue(new Error('Wrong recipient, payload audience != requiredAudience'));
    const res = await signIn();
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('GOOGLE_AUTH_FAILED');
    expect(JSON.stringify(res.body)).not.toMatch(/audience|recipient/i);
  });

  test('a payload with no email is refused', async () => {
    asGoogle({ sub: 'no-email-sub', email_verified: true });
    expect((await signIn()).status).toBe(401);
  });

  test('without a configured client id the feature is off (503) and Google is never called', async () => {
    env.GOOGLE_CLIENT_ID = '';
    const res = await signIn();
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GOOGLE_UNAVAILABLE');
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  test('a body that is not a token-shaped string is rejected before anything else', async () => {
    for (const body of [{}, { credential: 'short' }, { credential: 123 }, { credential: 'x'.repeat(5000) }]) {
      const res = await request(app).post('/api/auth/google').send(body);
      expect(res.status).toBe(400);
    }
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  test('a Google-only account cannot be logged into with a password (same generic error)', async () => {
    const p = profile();
    asGoogle(p);
    await signIn();
    const res = await request(app).post('/api/auth/login').send({ email: p.email, password: 'anything-at-all' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@gmail.test', password: 'anything-at-all' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual(unknown.body);
  });

  test('a BLOCKED user can still sign in but stays ineligible to claim', async () => {
    const p = profile();
    asGoogle(p);
    const first = await signIn();
    await User.updateOne({ _id: first.body.user._id }, { $set: { status: 'BLOCKED' } });
    const again = await signIn();
    expect(again.status).toBe(200);
    const claim = await request(app).post('/api/daily-streak/claim/initiate').set('Authorization', `Bearer ${again.body.token}`).send({});
    expect(claim.status).toBe(403);
    expect(claim.body.code).toBe('ACCOUNT_BLOCKED');
  });
});
