# Security

**Core principle: React controls the presentation, the backend controls the streak.** The browser can be manipulated (DevTools, edited requests, changed clock), so nothing of value is decided there. The frontend never stores or computes the streak, day, reward, lock state, timer, balance or eligibility — it fetches them from the API and renders them.

## Cheat attempts and how each is stopped

Every row is covered by an automated test (`backend/src/tests/`). See [TESTING.md](TESTING.md).

| Attempt | What happens | Which code stops it |
|---|---|---|
| Change streak / day / lock state in React DevTools or `localStorage` | No effect. The next `GET /api/daily-streak` returns the true state; React holds no business values. | `streak.service.getStreakStatus` is the only source; the frontend has no hardcoded streak, day, reward or balance |
| Move the PC/phone clock forward 24 h and claim early | Claim rejected `STILL_LOCKED`. The countdown is a picture only; at zero the UI re-asks the backend. | `clock.now()` (server time) in `checkEligibility`; frontend countdown uses `serverTime` + `performance.now()`, never `Date.now()` |
| Send `{ "day": 7 }` while only Day 2 is due | Ignored. The day is `lastClaimedDay + 1`, read from MongoDB. | `calculateCurrentDay`; zod `validate()` strips unknown body keys |
| Send `{ "reward": 1000000, "currency": "VES", "amount": … }` | Ignored. The amount comes from the `StreakReward` document. | `reward.service.getRewardForDay` |
| Send `{ "streak": 7 }` | Ignored. | The body is never read for streak |
| Send `{ "userId": "someoneElse" }` or use another user's request | Ignored. Identity comes only from the verified JWT. | `requireAuth` sets `req.user`; every query filters by `req.user._id` |
| Use **another user's** `claimToken` | `INVALID_CLAIM`; nobody is credited. | `ClaimSession.findOne({ token, userId })` |
| Claim a locked day / jump ahead | Rejected. | `checkEligibility` (waiting period, previous-day check, `lastClaimedDay` match) |
| Click Claim twice / repeat the same request | Reward granted **once**; the second call returns the saved result (`idempotent: true`). | `ClaimSession` status + stored `result` |
| Two requests at exactly the same moment | One succeeds, the other is a replay or `409`. Wallet changes by +N, **not** +2N. | Conditional `findOneAndUpdate` (`lastClaimedDay: day - 1`) + unique index `userId+cycleId+day` + a MongoDB **transaction** |
| Claim in tab A, then tab B | Tab B is rejected / shown the saved result. | `confirmClaim` re-validates everything |
| Skip the ad screen (call `confirm` immediately) | `INVALID_CLAIM` with `retryAfterSeconds`. | `cpaMinSeconds` checked against **server** time |
| No token / fake token / expired token | `401 UNAUTHORIZED` | `requireAuth` |
| Spam the claim endpoint | `429 TOO_MANY_REQUESTS` | `claimLimiter` (10/min per user) |
| Guess passwords | `429` after 50 attempts / 15 min / IP; identical error for unknown email and wrong password | `authLimiter`, `INVALID_CREDENTIALS` |
| Oversized body | `413` | `express.json({ limit: '10kb' })` |
| Blocked account | `403 ACCOUNT_BLOCKED` | `checkEligibility` |
| Skip a day and keep the streak | Streak is reset by the **server** when the window passes. A closed browser alone never resets it. | `checkMissedDay` / `resetStreak` |

## Why double claims are impossible (three layers)

1. **Conditional update** — the cycle only advances `if lastClaimedDay === day - 1`. MongoDB executes one update per document at a time, so only the first of two simultaneous requests matches.
2. **Unique index** — `StreakClaim {userId, cycleId, day}`: even if the logic were bypassed, MongoDB refuses a second claim row (E11000). Verified by a test that inserts a duplicate directly.
3. **Transaction** — advancing the cycle, `$inc` on the wallet, the ledger row, the claim row and the session update commit **together or not at all** (no half rewards). Requires a replica set (Atlas provides one).

## Authentication & sessions
- Passwords: **bcrypt** (cost 10); never stored or returned in plain text (`passwordHash` is `select: false`).
- **Google sign-in** (optional): Firebase Authentication runs the Google popup and gives the browser a signed ID token, which is sent to `POST /api/auth/google`. The backend verifies it itself (`jose`, Google's public keys: RS256 only, expiry, issuer and audience must be **our** Firebase project, the sign-in provider must be `google.com`), requires `email_verified`, and then issues our own JWT; the Firebase session is dropped in the browser straight away. The Firebase web config is public by design and no secret or service-account key is needed or stored. An email can be linked to only **one** Google account (the link is a conditional update), so a second Google account cannot take over it. Google-only accounts have no password; a password login for them gives the same generic error as a wrong password, with the same timing.
- **JWT** (HS256), 7 days by default (`JWT_EXPIRES_IN`), signed with `JWT_SECRET`. The token carries only the user id; the user is re-loaded from MongoDB on every request.
- Production refuses to start if `JWT_SECRET` is shorter than 32 characters.
- The frontend keeps the JWT in `localStorage` (an identity token, not a business value) and logs the user out on any `401 UNAUTHORIZED`.

## Transport, headers and input
- **helmet** security headers; `x-powered-by` disabled.
- **CORS** allows only the configured frontend origin(s) (`CLIENT_URL`, comma-separated).
- All input validated with **zod**; unknown fields are stripped.
- **Errors never leak internals:** a central handler converts every error to `{ success:false, code, message }`; `MongoServerError`, `CastError`, stack traces etc. are logged server-side only.

## Server time
All streak decisions use `clock.now()`. In **development only**, a time offset can be set via `/api/dev/time-travel` for testing. In production those routes are **not mounted** (404) and the clock ignores any offset — both asserted by tests.

## Audit trail
`AuditLog` records `STREAK_CLAIM_REQUEST`, `STREAK_CLAIM_SUCCESS`, `STREAK_CLAIM_REJECTED`, `STREAK_RESET`, `DUPLICATE_CLAIM` and `INVALID_CLAIM` with user, details, IP and user-agent so suspicious activity (e.g. a stolen token attempt) can be investigated.

## Secrets & environments
- Only `.env.example` files (empty values) are committed; `.env`, `.env.*` and `*.local` are git-ignored.
- The project uses the developer's **own** MongoDB Atlas cluster, JWT secret and deployments. No production database, server, JWT secret, API key, admin or payout credential is used or required.

## Known limitations (honest list)
- JWT in `localStorage` is readable by injected scripts if an XSS bug existed; mitigated by React's output escaping and no `dangerouslySetInnerHTML`, but an httpOnly cookie would be stronger.
- Rate limiters are in-memory per server instance (fine for one instance; use a shared store such as Redis when scaling out).
- No email verification, password reset, refresh tokens or token revocation list (a stolen token is valid until it expires).
- The CPA advertisement step is a placeholder; real ad verification (and fraud checks) will be added by the VELoop team.
- Gift-card rewards are recorded as wallet value (`GIFT_INR`); no real voucher is issued.
