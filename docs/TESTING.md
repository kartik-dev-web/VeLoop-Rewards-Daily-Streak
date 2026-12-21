# Testing

## How to run

```powershell
cd backend
npm test            # Jest + Supertest + mongodb-memory-server (in-memory replica set)
```
No Atlas connection is needed for the automated tests: they start a **single-node MongoDB replica set in memory**, because the claim logic uses transactions. Result at the time of writing: **3 suites, 56 tests, all passing**.

```powershell
cd frontend
npm run lint        # oxlint — clean
npm run build       # production build — clean
```

Postman: import `postman/VELoop_Daily_Streak.postman_collection.json` + `postman/Local.postman_environment.json` and run the collection (or `npx newman run …`, see below).

## Test matrix (spec section 111 / checklist)

| Scenario | How it is tested | Expected | Automated test (`backend/src/tests/`) |
|---|---|---|---|
| **Normal claim** | Register, initiate, confirm Day 1 | +5 VEs; Day 1 CLAIMED; Day 2 locked with countdown; ledger row + claim row exist and link (`balanceBefore 0 → balanceAfter 5`) | `normal claim flow › initiate gives nothing; confirm credits the wallet, ledger and claim row` · `…after claiming: Day 1 CLAIMED, Day 2 LOCKED…` |
| **Already claimed** | Confirm again with the same token; initiate again | Same saved result / `ALREADY_CLAIMED`; balance unchanged | `duplicates… › same confirm sent twice…` · `claiming the same day again is rejected…` |
| **Locked reward** | Initiate right after Day 1 | `400 STILL_LOCKED` + `nextClaimAt` | `locked days… › cannot claim Day 2 right after Day 1` |
| **Timer / changed device time** | The client clock never reaches the server; only server time unlocks the next day | Still locked until the *server* clock passes `nextClaimAt` | `locked days… › only SERVER time unlocks the next day` |
| **Missed day** | Claim Day 1 and 2, advance server time past the window | Backend detects the miss | `missed day and reset › missing the window resets the streak to Day 1` |
| **Reset** | Same scenario | Old cycle `BROKEN`, new cycle at Day 1, `wasReset: true`, earned rewards kept, `STREAK_RESET` audit entry | same test + `claiming after a missed window tells the user the streak was reset…` |
| **Not reset by closing the browser** | Return inside the window | Streak intact | `…closing the browser alone never resets the streak` |
| **Duplicate request** | Same confirm twice | Reward once, `idempotent: true` on the replay, 1 ledger row, 1 claim row | `same confirm sent twice: reward granted ONCE` |
| **Concurrent request** | `Promise.all` of 2 confirms (and of 2 full initiate+confirm flows) | **+5 VEs, not +10**; exactly one real claim | `two simultaneous confirms of the same token` · `two simultaneous full flows` |
| **Multiple tabs** | Tab A claims, tab B tries | Rejected | `a second tab cannot claim what the first tab already claimed` |
| **Fake reward / fake day / fake streak / fake user** | Body with `reward:1000000`, `day:7`, `streak:7`, `userId:<victim>` | All ignored; Day 1 and +5 VEs only; victim untouched | `cheat attempts › fake day / reward / streak / userId in the body are ignored` |
| **Jump to Day 7** | `{ day: 7 }` after Day 1 | Rejected; only one claim exists | `cannot jump straight to Day 7` |
| **Another user's token** | User B confirms user A's token | `INVALID_CLAIM`; nobody credited; `INVALID_CLAIM` audit entry | `another user's claim token is rejected…` |
| **Malformed / unknown token** | `not-a-uuid`, random uuid | `VALIDATION_ERROR` / `INVALID_CLAIM`, no internals in the message | `malformed / unknown tokens are rejected with friendly errors` |
| **Unauthorized request** | No token / fake token | `401 UNAUTHORIZED` | `page state › requires authentication` · `error format › wallet endpoints are protected` |
| **Skip the ad** | `confirm` immediately with `cpaMinSeconds = 5` | `INVALID_CLAIM` + `retryAfterSeconds`, then OK after 10 s of server time | `skipping the ad (confirm too early) is rejected by the server` |
| **Blocked account** | `status: BLOCKED` | `403 ACCOUNT_BLOCKED` | `blocked accounts cannot claim` |
| **Refresh / logout-login** | `GET` the page state repeatedly | Identical state from MongoDB each time | `after claiming: … survives "refresh"` · `each user only ever sees their own streak` |
| **Database integrity** | Claim → follow links | claim → reward snapshot → transaction → wallet | `normal claim flow` (follows `transactionId`) |
| **DB refuses duplicates even if code is bypassed** | Insert a duplicate `StreakClaim` directly | E11000 | `database refuses a duplicate claim row…` · `only one ACTIVE cycle per user` |
| **Full 7-day cycle** | Claim Days 1–7 in order | Wallet = 60 VEs + ₹8; cycle `COMPLETED`; next cycle starts at Day 1 and is locked until the interval passes | `full 7-day cycle › …` (2 tests) |
| **Rewards/timing are configuration** | Change a reward amount / `claimIntervalHours` in the DB | Behaviour changes with no code change | `reward amounts come from the database, not from code` · `changing claimIntervalHours / claimWindowHours…` |
| **Error format** | Unknown route, bad JSON | Standard `{success:false, code, message}` | `error format › …` |
| **Production safety** | Load the app with `NODE_ENV=production` | Dev time-travel routes → 404; clock ignores offsets; short JWT secret refuses to start; CORS only allows configured origins; helmet headers; 10 KB body limit → 413 | `production.test.js` (5 tests) |
| **Google sign-in** | Mocked Firebase token (jose) to `POST /api/auth/google` | New user + wallet + working JWT; same account on repeat; existing password account is linked (password still works); email cannot be taken over by a second Google account; unverified email / rejected token / non-Google provider → 401 with no details; our project's issuer+audience+RS256 are enforced; no project id → 503; Google-only account cannot password-login (generic error); BLOCKED user still ineligible | `google.test.js` (16 tests) |

### How the missed-day scenario was tested (spec section 103)
Real days cannot be waited out, so the **server clock** has a dev-only offset (`backend/src/utils/clock.js`):
1. Claim Day 1 and Day 2.
2. Advance server time past Day 3's window — in Jest via `clock.addOffset(49)`, in the running app via `POST /api/dev/time-travel { "hours": 72 }` (the dev panel in the UI and the Postman collection do exactly this).
3. Load the page / call initiate. Expected and observed: old cycle `BROKEN`, new cycle at Day 1, `wasReset: true`, banner "Your streak has been reset. Start again from Day 1.", wallet unchanged.

The offset is ignored and the route does not exist in production (tested).

## Manual UI verification (browser)

Performed against the real backend + MongoDB Atlas on 28 Nov 2026 (screenshots in `docs/screenshots/`):

| Check | Result | Evidence |
|---|---|---|
| Login → branded loader → skeleton → page | ✔ | – |
| Desktop 1280 layout vs the supplied design | ✔ | `01-desktop-1280.jpg` |
| Tablet 834 layout (4 + 3 grid, Day 7 spans 2) | ✔ | `02-tablet-834.jpg` |
| Mobile 390 dedicated layout | ✔ | `03-mobile-390.jpg` |
| Claim → CPA demo state → success reveal + new balance | ✔ | `07-cpa-demo-state.jpg`, `04-claim-success-dialog.jpg` |
| After claim: Day 1 *Claimed*, Day 2 locked with live countdown (23:59:45) | ✔ | `05-day2-locked-countdown.jpg` |
| Server time +24 h → Day 2 becomes *Today / Claim Reward* (no frontend logic) | ✔ | – |
| Server time +72 h → reset banner, Day 1 available, Checked In 0 | ✔ | `06-streak-reset-after-missed-day.jpg` |
| Streak history dialog lists real claims | ✔ | – |
| Login page (mobile) | ✔ | `08-login-mobile.jpg` |

### Responsive sweep
Layout was verified at **320, 360, 375, 390, 414, 430, 480, 600, 768, 820, 834, 991, 992, 1024, 1280, 1366, 1440 and 1920 px**, reloading the page at each width (the mobile and desktop layouts are different component trees). An in-page probe checked for: horizontal page scroll, content poking out of cards/tiles, clipped text, and touch targets < 44 px on phones. Final result: no issues at any width. (The dev-only time-travel buttons are exempt; they are not part of the product UI.)

## What is not covered by automated tests
- The React UI itself (verified manually/with the browser probe above, not with component tests).
- Real CPA/ad integration (placeholder by design).
- Load testing / multi-instance deployments (rate limits are per instance).
