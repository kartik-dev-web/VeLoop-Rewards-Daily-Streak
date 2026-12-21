# VELoop Rewards — Daily Streak System

A full-stack **MERN** implementation of the VELoop Rewards *Daily Streak*: an authenticated user logs in every day, keeps a consecutive-day streak and unlocks increasingly valuable rewards (VEs and Amazon gift-card value) over a 7-day cycle.

> **Golden rule: React controls the presentation. The backend controls the streak.**
> Streak, current day, claim state, reward amounts, the 24-hour timer, missed-day reset, wallet and transactions are all decided on the server from MongoDB and the server clock. The browser only renders what the API returns.

| Desktop | Mobile |
|---|---|
| ![Desktop](docs/screenshots/01-desktop-1280.jpg) | ![Mobile](docs/screenshots/03-mobile-390.jpg) |

More evidence (tablet, claim dialog, countdown, missed-day reset) is in [`docs/screenshots`](docs/screenshots) and [`docs/TESTING.md`](docs/TESTING.md).

## Live deployment

| | |
|---|---|
| **Frontend** (Vercel) | https://ve-loop-rewards-daily-streak.vercel.app |
| **Backend API** (Render) | https://veloop-daily-streak-api.onrender.com/api — health check: [`/api/health`](https://veloop-daily-streak-api.onrender.com/api/health) |
| **Database** | MongoDB Atlas (development cluster) |
| **Demo login** | `demo@veloop.test` / `Demo@12345` |

The live frontend talks to the live backend. The backend runs on Render's free tier, which sleeps when idle — the **first request after a break can take up to a minute**. Deployment details and the verification checklist are in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Contents
[Tech stack](#tech-stack) · [Architecture](#mern-architecture) · [Install & run](#installation--running-locally) · [Streak logic](#how-the-streak-works) · [Security](#security) · [API](#api-endpoints) · [Testing](#testing) · [Deployment](#deployment) · [Decisions & limitations](#design-decisions-pending-admin-confirmation) · [Docs index](#documentation)

## Tech stack
- **MongoDB Atlas** + **Mongoose** (transactions, unique/TTL/partial indexes)
- **Express.js** + **Node.js 20+** (JWT, bcrypt, zod, helmet, express-rate-limit)
- **React 19** (Vite) · **Bootstrap 5** grid/utilities + **CSS Modules** · React Router · Axios · Lucide icons · Framer Motion
- Tests: **Jest + Supertest + mongodb-memory-server** (replica set) · Postman/Newman collection

## MERN architecture

```mermaid
flowchart TD
    U[Authenticated user] --> R[React frontend<br/>presentation only]
    R -->|REST + JWT| E[Express API]
    E --> N[Node services<br/>streak / reward / wallet / transaction / audit]
    N --> M[(MongoDB)]
    M --- S[Streak cycles + claims]
    M --- C[Reward config]
    M --- W[Wallet + ledger]
    N --> V{Server validation<br/>server clock}
    V -->|ok| T[Transaction:<br/>advance cycle + credit wallet<br/>+ ledger + claim]
    T --> X[Next-claim timestamp<br/>nextClaimAt]
    X -->|serverTime + nextClaimAt| R
```

Backend layers (`backend/src`): `routes → middleware → controllers (thin) → services (all business logic) → models`. Frontend: `services/streakApi.js` is the only place that talks to the API; hooks `useStreak`, `useCountdown`, `useClaim` hold UI state.

```
veloop-daily-streak/
├─ backend/
│  ├─ src/ config/ controllers/ middleware/ models/ routes/ services/ validators/ utils/ seed/ tests/
│  └─ .env.example
├─ frontend/
│  ├─ src/ components/ pages/{DailyStreak,Login}/ services/ hooks/ context/ assets/ utils/
│  ├─ scripts/optimize-assets.mjs     (PNG → WebP, optional)
│  └─ .env.example
├─ docs/  API_DOCUMENTATION.md  DATABASE.md  SECURITY.md  TESTING.md  DEPLOYMENT.md  screenshots/  design-reference/
├─ postman/  collection + Local/Production environments
├─ render.yaml   (backend Blueprint)
└─ README.md
```

## Installation & running locally

**Prerequisites:** Node.js 20+, and a **MongoDB Atlas** cluster of your own (the claim transactions need a replica set; Atlas free tier is one).

```powershell
# 1. Backend
cd backend
npm install
copy .env.example .env      # then fill in MONGO_URI and JWT_SECRET (see below)
npm run seed                # reward config + 7 rewards + demo users
npm run dev                 # http://localhost:5000  (health: /api/health)

# 2. Frontend (new terminal)
cd frontend
npm install
copy .env.example .env      # VITE_API_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```

### Environment variables

| File | Variable | Meaning |
|---|---|---|
| `backend/.env` | `PORT` | API port (default 5000) |
| | `MONGO_URI` | **your own** Atlas connection string (include a database name, e.g. `…/veloop_daily_streak?…`) |
| | `JWT_SECRET` | long random string, ≥ 32 chars in production (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| | `JWT_EXPIRES_IN` | default `7d` |
| | `CLIENT_URL` | allowed frontend origin(s) for CORS, comma-separated |
| | `FIREBASE_PROJECT_ID` | optional: Firebase project id for "Continue with Google" (empty = off) |
| | `DEMO_PASSWORD` | optional password for the seeded demo users |
| `frontend/.env` | `VITE_API_URL` | API base URL incl. `/api` |
| | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` | optional: public Firebase web config for "Continue with Google" (the project id must match the backend `FIREBASE_PROJECT_ID`; any one empty hides the button; setup in docs/DEPLOYMENT.md) |

`.env.example` files hold names only. **Never commit real secrets** (`.env` is git-ignored). No production credentials are used anywhere.

> If your machine's DNS refuses `mongodb+srv://` lookups, the backend automatically retries with public DNS (see `config/db.js`).

### Demo credentials (development seed)
| Email | Password |
|---|---|
| `demo@veloop.test` (120 VEs) | `Demo@12345` (or the `DEMO_PASSWORD` you seeded) |
| `demo2@veloop.test` | same |

### Scripts
| Where | Command | Does |
|---|---|---|
| backend | `npm run dev` / `npm start` | run the API (nodemon / node) |
| backend | `npm run seed` | idempotent seed |
| backend | `npm test` | 36 Jest tests (in-memory replica set) |
| frontend | `npm run dev` / `build` / `lint` | dev server / production build / oxlint |
| frontend | `npm run assets` | regenerate optimized WebP images from the supplied PNGs (optional; the WebPs are committed) |

### Testing the timer and the missed-day reset without waiting
In development the API exposes `POST /api/dev/time-travel { "hours": 24 }` (and the page shows a **DEV · server time** bar with +1h / +24h / +48h / +72h / reset). It moves the **server** clock only. In production these routes do not exist.

## How the streak works

### Reward table (stored in MongoDB `streakrewards`, not in React)
| Day | Reward | Day | Reward |
|---|---|---|---|
| 1 | +5 VEs | 5 | ₹2 Amazon Gift Card |
| 2 | +10 VEs | 6 | +30 VEs |
| 3 | +15 VEs | 7 | ₹5 Amazon Gift Card — **Ultimate Reward** |
| 4 | ₹1 Amazon Gift Card | | |

Change a reward (or the timing) in the database and the UI updates with **no code change**.

### The time rule (configurable in `StreakConfig`, never hardcoded)
- After claiming day *N* at `lastClaimAt`, day *N+1* **opens** at `nextClaimAt = lastClaimAt + claimIntervalHours` (24 h) → shown as a countdown.
- It **closes** at `windowEndsAt = nextClaimAt + claimWindowHours` (24 h).
- Not claimed by `windowEndsAt` ⇒ **missed**: the backend marks the cycle `BROKEN` and starts a new cycle at **Day 1**, immediately claimable. Earned rewards are kept.
- A user is never reset because the browser was closed — only by these server-side rules.

### Cycles
A 7-day round is a `StreakCycle` (`ACTIVE` → `COMPLETED` or `BROKEN`). The day due now is always `lastClaimedDay + 1`. After Day 7 the cycle is `COMPLETED` and the next cycle starts at Day 1, opening after the normal interval. A user can have only one active cycle (partial unique index).

### Claim flow (two steps)

```mermaid
sequenceDiagram
    participant U as User / React
    participant A as Express API
    participant D as MongoDB
    U->>A: POST /claim/initiate (empty body)
    A->>D: load cycle, missed-day check, eligibility
    A->>D: create ClaimSession (token, day, expiry)
    A-->>U: claimToken, minAdSeconds   (nothing granted)
    Note over U: CPA demo screen (placeholder, grants nothing)
    U->>A: POST /claim/confirm { claimToken }
    A->>D: re-validate EVERYTHING (server time, ad time, day, owner)
    A->>D: TRANSACTION: advance cycle (conditional) + $inc wallet + ledger + claim + session
    A-->>U: reward, balance, transactionId
    U->>A: GET /daily-streak
    A-->>U: full fresh state → UI redraws (Day claimed, next-day countdown)
```

The backend checks on every claim: authenticated → streak exists → missed day handled → current day (derived, never sent) → previous day claimed → waiting period over (server time) → not already claimed → account eligible → only then grant.

### Timer architecture
The backend returns `serverTime` and `nextClaimAt`. The countdown shows `nextClaimAt − (serverTime + performance.now() elapsed)` — it never uses `Date.now()`, so changing the device clock changes nothing. When it reaches zero the frontend **asks the backend again** and the button only becomes *Claim Reward* if the backend says `AVAILABLE`.

### Wallet & transactions
Rewards are credited to a real `Wallet` (`VES` and `GIFT_INR` balances, atomic `$inc`) and every claim writes a `WalletTransaction` ledger row (`balanceBefore → balanceAfter`, unique `referenceId`). The header balance and the success dialog read the balance from the API. Trace a claim in MongoDB: claim → reward → transaction → wallet (see [DATABASE.md](docs/DATABASE.md)).

## Database schema

MongoDB collections (Mongoose models in `backend/src/models/`; full field lists, indexes and example queries in [docs/DATABASE.md](docs/DATABASE.md)):

| Collection | Purpose | Key constraints |
|---|---|---|
| `users` | accounts (bcrypt hash, `ACTIVE`/`BLOCKED`) | unique `email` |
| `wallets` | balances `VES` and `GIFT_INR` | unique `userId` |
| `streakconfigs` | interval, window, total days, min ad time | one document |
| `streakrewards` | the 7 rewards (amount, type, currency, asset, badge) | unique `day` |
| `streakcycles` | one 7-day round per user (`lastClaimedDay`, `nextClaimAt`, `windowEndsAt`) | **one ACTIVE cycle per user** (partial unique index) |
| `streakclaims` | claim history with a reward snapshot | **unique `userId + cycleId + day`** |
| `claimsessions` | initiated-but-unconfirmed claims (idempotency) | unique `token`, TTL on `expiresAt` |
| `wallettransactions` | ledger (`balanceBefore → balanceAfter`) | unique `transactionId`, unique `referenceId` |
| `auditlogs` | security diary (6 event types) | indexed by event and user |

Relationship after every claim: `StreakClaim → StreakReward (+ snapshot) → WalletTransaction → Wallet`.

## Security
Anti-cheat is enforced by the backend, never the browser: ignored fake `day/reward/streak/userId`, server-only time, user identity from the JWT only, tokens bound to their owner, idempotent claims, conditional update + unique index + transaction against concurrent claims, rate limiting, helmet/CORS, validation, audit log. Full table with the code and test for each attack: **[docs/SECURITY.md](docs/SECURITY.md)**.

## API endpoints
`GET /api/daily-streak` · `GET /api/daily-streak/status` · `POST /api/daily-streak/claim/initiate` · `POST /api/daily-streak/claim/confirm` · `GET /api/daily-streak/history` · `GET /api/wallet` · `GET /api/wallet/transactions` · `POST /api/auth/register` (emails a 6-digit code) · `POST /api/auth/register/verify` · `POST /api/auth/register/resend` · `POST /api/auth/login` · `GET /api/auth/me`.
Details, real example responses and error codes: **[docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)**. Postman: import [`postman/`](postman) (34 requests, 56 assertions — happy path, negative tests, missed-day reset).

## Frontend notes
- **Bootstrap 5** provides the page `container`, the hero / stats / reward-card / info-strip **grid** (`row` + `col-*`) and flex/spacing/display utilities; **CSS Modules** provide the visual design. Breakpoints follow Bootstrap (`md` 768, `lg` 992).
- Dedicated **mobile** layout (not a shrunken desktop), an interpolated **tablet** layout (4 + 3 cards), 7-across **desktop**; verified from 320 to 1920 px.
- Branded loader → themed skeleton → page; friendly error state with retry; reset banner; CPA demo state; history dialog.
- Subtle motion on the gift and crown artwork (float, masked shine, glow); respects `prefers-reduced-motion`.
- Icons from Lucide React; supplied artwork optimized to WebP.

## Testing
`cd backend && npm test` → **36 tests passing** (normal/duplicate/concurrent claims, locked days, fake day/reward/streak/user, timer/clock, missed day + reset, full 7-day cycle, production safety). Test matrix, the missed-day procedure and the manual browser/responsive verification: **[docs/TESTING.md](docs/TESTING.md)**.

## Deployment
MongoDB Atlas + Render (backend, `render.yaml`) + Vercel/Netlify (frontend, SPA rewrite included). Step-by-step with a verification checklist: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Design decisions

The brief leaves some details open. **Confirmed by the Admin (30 Nov 2026):**
1. **Missed claim window → reset to Day 1.** If the user misses the 24-hour claim window, the streak resets to Day 1. There is **no midnight (IST) cutoff**. *Implementation:* after a claim, the next day unlocks after `claimIntervalHours` (24 h) and stays open for `claimWindowHours` (24 h); if it is not claimed in that window the server marks the cycle `BROKEN` and starts a new one at Day 1.
2. **After Day 7 → new cycle, Day 1 locked for 24 h.** Claiming Day 7 completes the cycle and starts a new one whose Day 1 stays locked until the next 24-hour wait is completed. The page then shows the new cycle with a countdown.
3. **Both timings are configurable.** `claimIntervalHours` and `claimWindowHours` live in the `StreakConfig` document (not in code or React); changing them changes the behaviour with no code change (covered by a test).

**Still open (the implementation's choice is documented; each is a configuration or one-function change):**
4. **Claim API:** `initiate` + `confirm` instead of a single `POST /claim`, so the ad step can never grant a reward and the minimum ad time is enforced by the server.
5. **Gift-card rewards (₹1/₹2/₹5):** credited as gift-card **value** (`GIFT_INR`) in the wallet, kept separate from VEs; no real voucher is issued.
6. **Registration:** a simple register/login is provided in addition to the seeded demo users.
7. **Streak shown before the first claim:** the page shows **0 Day Streak** until Day 1 is claimed, then 1 (the brief's §6 shows "1 Day" for a new user, §8 shows 1 only after claiming).

## Known limitations
- The CPA/advertisement step is a **placeholder** (by design; real CPA is integrated later by VELoop).
- JWT is stored in `localStorage`; no refresh tokens, email verification or password reset. Rate limits are in-memory per instance. (See [SECURITY.md](docs/SECURITY.md).)
- The VR shield logo and the small Amazon "a" mark are inline-SVG stand-ins until the official files are supplied; days 4 and 7 use the supplied artwork, which is busier than the plain gift/crown in the mock-up.
- The mobile hero banner is the supplied image (its headline is part of the picture).
- Render's free tier sleeps when idle.

## Assets & credits
Reward artwork (coins, gift box, crown, Amazon card, flame, calendar, shield, hero art) is from the supplied VELoop design assets; reference designs are in [`docs/design-reference`](docs/design-reference). Icons: Lucide.

## Documentation
| Doc | Contents |
|---|---|
| [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | every endpoint, real responses, error codes |
| [docs/DATABASE.md](docs/DATABASE.md) | models, indexes, relationships, how to trace a claim |
| [docs/SECURITY.md](docs/SECURITY.md) | every cheat attempt and what stops it |
| [docs/TESTING.md](docs/TESTING.md) | test matrix, missed-day procedure, manual + responsive verification |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Atlas, Render, Vercel/Netlify, env vars, live checklist |
