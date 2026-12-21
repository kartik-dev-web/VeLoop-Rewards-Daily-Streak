# API Documentation

Base URL (local): `http://localhost:5000/api` · Content type: `application/json`
All example responses below are **real output** from the running backend (IDs/timestamps shortened where noted).

## Conventions

- **Auth:** every `/daily-streak` and `/wallet` route needs `Authorization: Bearer <JWT>`. The user is **always** taken from the verified token — a `userId` in a body, query or header is ignored.
- **Bodies are validated and stripped** (zod). Unknown fields such as `day`, `reward`, `amount`, `streak`, `userId` never reach the business logic.
- **Time is server time.** Responses include `serverTime` (ISO-8601 UTC); the frontend counts down from `nextClaimAt` relative to `serverTime`.
- **Success:** `{ "success": true, ... }` · **Error:** `{ "success": false, "code": "...", "message": "...", ...extra }`. Raw database or stack-trace text is never returned.
- **Rate limits:** claim endpoints — 10 requests/minute per user; register/login — 50 requests/15 minutes per IP. Exceeding returns `429 TOO_MANY_REQUESTS`.
- **Body size limit:** 10 KB (`413 PAYLOAD_TOO_LARGE`).

## Endpoint summary

| Method | URL | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | – | Liveness + server time |
| POST | `/api/auth/register` | – | Create user + empty wallet, returns JWT |
| POST | `/api/auth/login` | – | Returns JWT |
| POST | `/api/auth/google` | – | "Continue with Google": verifies the Firebase ID token from the Google popup, logs in / creates / links the account, returns JWT |
| GET | `/api/auth/me` | ✔ | Current user (session restore on refresh) |
| GET | `/api/daily-streak` | ✔ | **Everything the page needs** (runs the missed-day check first) |
| GET | `/api/daily-streak/status` | ✔ | Lightweight state (timer-zero refresh) |
| POST | `/api/daily-streak/claim/initiate` | ✔ | Step 1: validate + create a claim session (grants nothing) |
| POST | `/api/daily-streak/claim/confirm` | ✔ | Step 2: re-validate and **grant the reward** (transaction) |
| GET | `/api/daily-streak/history?page=1` | ✔ | Claim history (20 per page) |
| GET | `/api/wallet` | ✔ | Balances |
| GET | `/api/wallet/transactions?page=1` | ✔ | Wallet ledger (20 per page) |
| POST | `/api/dev/time-travel` | – | **Dev only** — move server time forward (404 in production) |
| POST | `/api/dev/time-reset` | – | **Dev only** — reset the offset |
| GET | `/api/dev/time` | – | **Dev only** — current offset |

> **Why initiate + confirm instead of one `POST /claim`?** The brief shows a CPA-advertisement step between the click and the reward. Splitting the claim lets the backend validate *before* the ad, enforce a minimum ad time with server time, and guarantee that the ad screen itself can never grant anything. Only `confirm` gives a reward.

---

## Auth

### POST `/api/auth/register`
Body: `{ "name": "Asha", "email": "asha@example.com", "password": "Passw0rd!x" }` (name 1–80 chars, valid email, password 8–128 chars)

`201`
```json
{
  "success": true,
  "token": "<JWT>",
  "user": { "name": "Asha", "email": "asha@example.com", "status": "ACTIVE", "_id": "6b0b08450099901578fc210b", "createdAt": "2026-11-28T16:58:45.111Z", "updatedAt": "2026-11-28T16:58:45.111Z" }
}
```
Errors: `409 EMAIL_TAKEN`, `400 VALIDATION_ERROR`.

### POST `/api/auth/google`
Body: `{ "credential": "<Firebase ID token (JWT) obtained after the Google popup>" }` → `200` same shape as login (`token`, `user`).
The server verifies the token itself (Google's RS256 signature, expiry, **issuer and audience = our Firebase project**, that the user signed in **with Google**, and `email_verified`); nothing the browser claims about the user is trusted. Then: a known Google account logs in; an existing email+password account with the same (Google-verified) email is **linked** and keeps working with its password; a new email creates the user + empty wallet.
Errors: `401 GOOGLE_AUTH_FAILED` (bad/expired/other-project token, not a Google sign-in, unverified email, or the email is already linked to a different Google account), `503 GOOGLE_UNAVAILABLE` (no `FIREBASE_PROJECT_ID` configured), `400 VALIDATION_ERROR`. Details of why a token was refused are logged server-side only.

### POST `/api/auth/login`
Body: `{ "email": "asha@example.com", "password": "Passw0rd!x" }` → `200` same shape as register.
Wrong email **or** password → `401`:
```json
{ "success": false, "code": "INVALID_CREDENTIALS", "message": "Incorrect email or password." }
```
(The same error is used for unknown email and wrong password, so accounts cannot be probed.)

### GET `/api/auth/me`
→ `200 { "success": true, "user": { ... } }` · no/invalid/expired token → `401 UNAUTHORIZED`.

---

## Daily Streak

### GET `/api/daily-streak`
The backend loads (or creates) the user's active cycle, **detects a missed day and resets first**, then returns the full page state. The frontend only renders it.

`200` (cards 3–7 omitted here for brevity; the real response contains all 7)
```json
{
  "success": true,
  "serverTime": "2026-11-28T16:58:45.306Z",
  "streak": {
    "cycleId": "6b0b08450099901578fc210d",
    "cycleNumber": 1,
    "status": "ACTIVE",
    "currentStreak": 0,
    "currentDay": 1,
    "checkedIn": 0,
    "totalRewards": 7,
    "nextClaimAt": null,
    "windowEndsAt": null,
    "canClaim": true,
    "wasReset": false,
    "missedDay": null
  },
  "stats": {
    "totalRewards": 7,
    "checkedIn": 0,
    "nextReward": { "type": "VES", "currency": "VES", "amount": 5, "title": "Daily Reward", "subtitle": "5 VEs", "assetType": "coin", "badge": null, "label": "+5 VEs" }
  },
  "ultimateReward": {
    "day": 7, "type": "GIFT_CARD", "currency": "INR", "amount": 5, "title": "Ultimate Reward",
    "subtitle": "Amazon Gift Card", "assetType": "crown", "badge": "VIP", "label": "₹5 Amazon Gift Card",
    "status": "LOCKED", "unlockDay": 7
  },
  "wallet": { "VES": 0, "GIFT_INR": 0 },
  "claimConfig": { "cpaMinSeconds": 5 },
  "rewards": [
    { "day": 1, "status": "AVAILABLE", "isToday": true,  "reward": { "type": "VES", "currency": "VES", "amount": 5,  "title": "Daily Reward", "subtitle": "5 VEs",  "assetType": "coin", "badge": null, "label": "+5 VEs" } },
    { "day": 2, "status": "LOCKED",    "isToday": false, "reward": { "type": "VES", "currency": "VES", "amount": 10, "title": "Daily Reward", "subtitle": "10 VEs", "assetType": "coin", "badge": null, "label": "+10 VEs" } }
  ]
}
```

**Card `status`** (decided by the backend): `CLAIMED` · `AVAILABLE` (claimable now, `isToday: true`) · `LOCKED` (future day, or the next day while its timer runs — that card also carries `nextClaimAt`) · `MISSED`.

| Field | Meaning |
|---|---|
| `streak.currentStreak` / `checkedIn` | Days claimed in the **current cycle** |
| `streak.currentDay` | The one day that is due now = `lastClaimedDay + 1` |
| `streak.nextClaimAt` | When the next day opens (`lastClaimAt + claimIntervalHours`) |
| `streak.windowEndsAt` | When it closes; unclaimed after this ⇒ streak is reset |
| `streak.wasReset` / `missedDay` | `true` (until the first claim of the new cycle) so the UI can show the reset banner |
| `claimConfig.cpaMinSeconds` | Minimum demo-ad display time enforced by the server |

After a claim the same endpoint returns, for example, `Day 1 → CLAIMED`, and Day 2 → `{ "status": "LOCKED", "isToday": true, "nextClaimAt": "2026-11-29T16:58:45.352Z" }`.

### GET `/api/daily-streak/status`
```json
{ "success": true, "serverTime": "2026-11-28T16:58:45.322Z", "currentDay": 1, "currentStreak": 0,
  "todayStatus": "AVAILABLE", "canClaim": true, "nextClaimAt": null, "wasReset": false }
```
Intended for the "timer reached zero" check; the UI changes to *Claim Reward* **only** if the backend says `AVAILABLE`.

### POST `/api/daily-streak/claim/initiate`
Body: `{}` — the day is derived from the user's streak state. Anything sent (`day`, `reward`, `streak`, `userId`) is ignored.

`200`
```json
{
  "success": true,
  "claimToken": "7b8c33a1-bc9f-4ed3-abce-262b619726a9",
  "day": 1,
  "reward": { "type": "VES", "currency": "VES", "amount": 5, "title": "Daily Reward", "subtitle": "5 VEs", "assetType": "coin", "badge": null, "label": "+5 VEs" },
  "minAdSeconds": 5,
  "expiresAt": "2026-11-28T17:03:45.329Z",
  "serverTime": "2026-11-28T16:58:45.329Z"
}
```
Repeated calls while a session is pending return the **same** token (so the ad timer cannot be restarted). Nothing is granted yet.

### POST `/api/daily-streak/claim/confirm`
Body: `{ "claimToken": "<uuid from initiate>" }`

The backend re-validates **everything** (token belongs to this user, not expired, ad shown long enough, streak still valid, day due, previous day claimed, not already claimed, waiting period over, account not blocked), then — in one MongoDB transaction — advances the cycle, credits the wallet, writes the ledger row and the claim row.

`200`
```json
{
  "success": true,
  "idempotent": false,
  "day": 1,
  "reward": { "type": "VES", "currency": "VES", "amount": 5, "title": "Daily Reward", "subtitle": "5 VEs", "assetType": "coin", "badge": null, "label": "+5 VEs" },
  "balanceAfter": 5,
  "balances": { "VES": 5, "GIFT_INR": 0 },
  "transactionId": "TXN-5ada618b-ee50-4d9b-b39b-1931580e2eff",
  "referenceId": "STREAK-FAF0D7E4",
  "claimedAt": "2026-11-28T16:58:45.352Z",
  "nextClaimAt": "2026-11-29T16:58:45.352Z",
  "cycleCompleted": false
}
```
**Idempotent:** sending the same confirm again returns the saved result with `"idempotent": true` and **no second credit**. Two simultaneous confirms ⇒ exactly one reward.

After this call the frontend re-fetches `GET /api/daily-streak` and redraws the whole page from the response.

### GET `/api/daily-streak/history?page=1`
```json
{
  "success": true, "page": 1, "limit": 20, "total": 1,
  "items": [{
    "claimId": "CLM-347e2047-1578-44e7-a625-59460c487d7c", "cycleId": "6b0b08450099901578fc210d", "day": 1,
    "reward": { "rewardType": "VES", "currency": "VES", "amount": 5, "title": "Daily Reward" },
    "status": "SUCCESS", "claimedAt": "2026-11-28T16:58:45.352Z",
    "transactionId": "TXN-5ada618b-ee50-4d9b-b39b-1931580e2eff"
  }]
}
```
`reward` is the **snapshot taken at claim time**, so later configuration changes do not rewrite history.

---

## Wallet

### GET `/api/wallet`
```json
{ "success": true, "balances": { "VES": 5, "GIFT_INR": 0 } }
```
`VES` = VELoop reward points. `GIFT_INR` = rupee value of gift-card rewards earned (kept separate from VEs).

### GET `/api/wallet/transactions?page=1`
```json
{
  "success": true, "page": 1, "limit": 20, "total": 1,
  "items": [{
    "transactionId": "TXN-5ada618b-ee50-4d9b-b39b-1931580e2eff", "userId": "6b0b08450099901578fc210b",
    "type": "CREDIT", "rewardType": "VES", "currency": "VES", "amount": 5, "source": "DAILY_STREAK", "streakDay": 1,
    "referenceId": "STREAK-FAF0D7E4", "balanceBefore": 0, "balanceAfter": 5, "status": "SUCCESS",
    "createdAt": "2026-11-28T16:58:45.359Z"
  }]
}
```

---

## Dev-only helpers (never available in production)

`POST /api/dev/time-travel` · body `{ "hours": 24.1 }` (−8760…8760) · adds to the **server clock offset** so unlock / missed-day scenarios can be tested without waiting. `POST /api/dev/time-reset` clears it. These routes are not mounted when `NODE_ENV=production`, and the clock ignores any offset in production (both covered by tests).

---

## Error codes

| `code` | HTTP | Message shown to the user | When |
|---|---|---|---|
| `UNAUTHORIZED` | 401 | Please log in to continue. | Missing/invalid/expired token |
| `INVALID_CREDENTIALS` | 401 | Incorrect email or password. | Bad login |
| `ACCOUNT_BLOCKED` | 403 | This account is not eligible to claim rewards. | User `status: BLOCKED` |
| `VALIDATION_ERROR` | 400 | Some of the details you entered are not valid. | Bad body/query (`fields` lists the offending keys) |
| `INVALID_CLAIM` | 400 | Unable to process your reward. Please try again. | Unknown/foreign/expired token, ad skipped (`retryAfterSeconds` included), day mismatch |
| `STILL_LOCKED` | 400 | Your next reward is not available yet. | Waiting period not over (`nextClaimAt` included) |
| `STREAK_RESET` | 409 | Your streak has been reset. Start again from Day 1. | Window was missed; a new cycle was started |
| `ALREADY_CLAIMED` / `DUPLICATE_CLAIM` | 409 | This reward has already been claimed. | Same day claimed twice / race lost |
| `EMAIL_TAKEN` | 409 | An account with this email already exists. | Register |
| `PAYLOAD_TOO_LARGE` | 413 | That request is too large. | Body > 10 KB |
| `TOO_MANY_REQUESTS` | 429 | Too many attempts. Please wait a moment. | Rate limit |
| `NOT_FOUND` | 404 | We could not find what you were looking for. | Unknown route (also dev routes in production) |
| `SERVER_ERROR` | 500 | Unable to process your reward. Please try again. | Anything unexpected (details logged server-side only) |

Examples (real):
```json
{ "success": false, "code": "STILL_LOCKED", "message": "Your next reward is not available yet.", "nextClaimAt": "2026-11-29T16:58:45.352Z" }
{ "success": false, "code": "STREAK_RESET", "message": "Your streak has been reset. Start again from Day 1." }
{ "success": false, "code": "VALIDATION_ERROR", "message": "Some of the details you entered are not valid.", "fields": ["claimToken"] }
```
