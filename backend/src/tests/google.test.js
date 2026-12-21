// Google's key download and signature check are mocked (jose); our own checks (provider, verified email,
// linking rules) and the issuer/audience we ask jose to enforce run for real.
const mockJwtVerify = jest.fn();
jest.mock('jose', () => ({
  createRemoteJWKSet: jest.fn(() => 'FIREBASE_KEYS'),
  jwtVerify: (...args) => mockJwtVerify(...args),
}));

const request = require('supertest');
const { startDb, stopDb, app } = require('./helpers');
const { env } = require('../config/env');
const User = require('../models/User');
const Wallet = require('../models/Wallet');

beforeAll(startDb);
afterAll(stopDb);

const PROJECT_ID = 'veloop-test-project';
const CREDENTIAL = 'x'.repeat(40); // shape-valid; the mock decides what it "contains"
let n = 0;
// What Firebase puts in the ID token after a Google sign-in. `googleSub` is Google's own user id.
const profile = ({ googleSub = `google-sub-${++n}`, firebase, ...over } = {}) => ({
  sub: `firebase-uid-${n}`,
  email: `g${n}-${Date.now()}@gmail.test`,
  email_verified: true,
  name: 'Gina Google',
  firebase: firebase || { sign_in_provider: 'google.com', identities: { 'google.com': [googleSub], email: [] } },
  ...over,
});
const asGoogle = (payload) => mockJwtVerify.mockResolvedValue({ payload });
const signIn = (credential = CREDENTIAL) => request(app).post('/api/auth/google').send({ credential });

beforeEach(() => {
  env.FIREBASE_PROJECT_ID = PROJECT_ID;
  mockJwtVerify.mockReset();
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

  test('only tokens of OUR Firebase project are accepted (issuer, audience and algorithm are enforced)', async () => {
    asGoogle(profile());
    await signIn();
    expect(mockJwtVerify).toHaveBeenCalledWith(CREDENTIAL, 'FIREBASE_KEYS', {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${PROJECT_ID}`,
      audience: PROJECT_ID,
    });
  });

  test("the stored Google id is Google's own user id, not the Firebase uid", async () => {
    const p = profile({ googleSub: 'real-google-sub-123' });
    asGoogle(p);
    await signIn();
    const u = await User.findOne({ email: p.email }).select('+googleId');
    expect(u.googleId).toBe('real-google-sub-123');
  });

  test('a token from another sign-in method (not Google) is refused and creates nothing', async () => {
    const p = profile({ firebase: { sign_in_provider: 'password', identities: { email: ['x@y.test'] } } });
    asGoogle(p);
    const res = await signIn();
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('GOOGLE_AUTH_FAILED');
    expect(await User.countDocuments({ email: p.email })).toBe(0);
  });

  test('a Google token without a Google identity is refused', async () => {
    asGoogle(profile({ firebase: { sign_in_provider: 'google.com', identities: {} } }));
    expect((await signIn()).status).toBe(401);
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
    asGoogle(profile({ email, googleSub: 'owner-sub' }));
    expect((await signIn()).status).toBe(200);

    asGoogle(profile({ email, googleSub: 'attacker-sub' }));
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
    mockJwtVerify.mockRejectedValue(new Error('unexpected "aud" claim value'));
    const res = await signIn();
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('GOOGLE_AUTH_FAILED');
    expect(JSON.stringify(res.body)).not.toMatch(/aud|claim/i);
  });

  test('a payload with no email is refused', async () => {
    asGoogle({ sub: 'no-email-sub', email_verified: true, firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['s'] } } });
    expect((await signIn()).status).toBe(401);
  });

  test('without a configured Firebase project the feature is off (503) and nothing is verified', async () => {
    env.FIREBASE_PROJECT_ID = '';
    const res = await signIn();
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('GOOGLE_UNAVAILABLE');
    expect(mockJwtVerify).not.toHaveBeenCalled();
  });

  test('a body that is not a token-shaped string is rejected before anything else', async () => {
    for (const body of [{}, { credential: 'short' }, { credential: 123 }, { credential: 'x'.repeat(5000) }]) {
      const res = await request(app).post('/api/auth/google').send(body);
      expect(res.status).toBe(400);
    }
    expect(mockJwtVerify).not.toHaveBeenCalled();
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
