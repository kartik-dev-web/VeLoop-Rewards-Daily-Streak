# Database (MongoDB + Mongoose)

MongoDB Atlas (a replica set — **required**, because claims use multi-document transactions).
Models live in `backend/src/models/`. Database name used in development: `veloop_daily_streak`.

## Relationships

```mermaid
erDiagram
    User ||--|| Wallet : "has one"
    User ||--o{ StreakCycle : "has many (one ACTIVE)"
    StreakCycle ||--o{ StreakClaim : "has many"
    StreakReward ||--o{ StreakClaim : "rewardId + snapshot"
    StreakClaim ||--|| WalletTransaction : "transactionId"
    User ||--o{ ClaimSession : "pending claims (TTL)"
    User ||--o{ AuditLog : "security diary"
    StreakConfig ||--o{ StreakReward : "configures the cycle"
```

**Traceable chain after every successful claim (spec section 104):**
`StreakClaim` → `StreakReward` (and a `rewardSnapshot`) → `WalletTransaction` (`balanceBefore` → `balanceAfter`) → `Wallet.balances`. Every step also writes an `AuditLog` entry.

## Collections

### `users`
| Field | Type | Notes |
|---|---|---|
| `name` | String | 1–80 chars |
| `email` | String | **unique**, lower-cased |
| `passwordHash` | String | bcrypt (`select: false`, never returned). Absent for Google-only accounts |
| `googleId` | String, unique + sparse | Google's own user id (from the verified Firebase token), set by "Continue with Google" (`select: false`, never returned) |
| `status` | `ACTIVE` \| `BLOCKED` | `BLOCKED` fails the "account eligible?" claim check |
| `createdAt/updatedAt` | Date | |

### `wallets`
| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId | **unique** — one wallet per user |
| `balances.VES` | Number ≥ 0 | VELoop reward points |
| `balances.GIFT_INR` | Number ≥ 0 | Rupee value of gift-card rewards earned |

Balances are only changed with an atomic `$inc` inside the claim transaction — never "read, add in JS, save".

### `streakconfigs` (one document, key `DAILY_STREAK`)
| Field | Default | Meaning |
|---|---|---|
| `totalDays` | 7 | Days in a cycle |
| `claimIntervalHours` | 24 | Wait after a claim before the next day opens |
| `claimWindowHours` | 24 | How long the next day stays open before the streak breaks |
| `resetRule` | `RESET_TO_DAY_1` | Documented rule |
| `cpaMinSeconds` | 5 | Minimum time the demo ad must be shown (server-enforced) |
| `active` | true | Feature switch |

Changing these needs **no code or frontend change** (covered by a test).

### `streakrewards` (one document per day)
| Field | Type | Notes |
|---|---|---|
| `day` | Number | **unique**, 1…7 |
| `rewardType` | `VES` \| `GIFT_CARD` | |
| `currency` | `VES` \| `INR` | |
| `amount` | Number | 5, 10, 15, 1, 2, 30, 5 |
| `title`, `subtitle` | String | "Daily Reward" / "5 VEs" / "Amazon Gift Card" |
| `assetType` | `coin` \| `gift-box` \| `amazon-card` \| `crown` | identifies an image; the image file itself lives in the frontend |
| `badge` | String? | `Gift Card`, `Coin`, `VIP` |
| `active`, `metadata` | | |

### `streakcycles` (one 7-day round per user)
| Field | Type | Notes |
|---|---|---|
| `userId` | ObjectId | indexed |
| `cycleNumber` | Number | 1, 2, 3 … |
| `status` | `ACTIVE` \| `COMPLETED` \| `BROKEN` | `BROKEN` = missed day |
| `lastClaimedDay` | Number 0…7 | **the key field**: the day due now is `lastClaimedDay + 1` |
| `lastClaimAt` | Date? | server time of the last claim |
| `nextClaimAt` | Date? | `lastClaimAt + claimIntervalHours` |
| `windowEndsAt` | Date? | `nextClaimAt + claimWindowHours` |
| `startReason` | `FIRST` \| `COMPLETED` \| `RESET` | `RESET` drives the "streak has been reset" banner |
| `missedDay` | Number? | for `RESET` cycles: the day that was missed |
| `startedAt`, `endedAt` | Date | |

**Index:** `{ userId: 1 }` **unique, partial** (`status: 'ACTIVE'`) — a user can only ever have **one active cycle**, which also blocks racing "create cycle" calls.

### `streakclaims` (claim history)
| Field | Type | Notes |
|---|---|---|
| `claimId` | String | **unique** (`CLM-…`) |
| `userId`, `cycleId`, `day` | | who / which cycle / which day |
| `rewardId` | ObjectId | the `StreakReward` used |
| `rewardSnapshot` | `{rewardType, currency, amount, title}` | copy at claim time |
| `status` | `SUCCESS` | |
| `claimedAt` | Date | server time |
| `transactionId` | String | link to the ledger |

**Indexes:** `{ userId, cycleId, day }` **unique** (the last safety net against duplicate claims — MongoDB rejects the second insert with E11000); `{ userId, claimedAt: -1 }`.

### `claimsessions` (a claim that was initiated but not yet confirmed)
| Field | Type | Notes |
|---|---|---|
| `token` | String | **unique** random UUID |
| `userId`, `cycleId`, `day` | | what is being claimed (day computed by the server) |
| `status` | `PENDING` \| `CONFIRMED` \| `EXPIRED` | |
| `createdAt`, `expiresAt` | Date | session lives 5 minutes |
| `result` | Mixed | the saved response, returned again for a repeated confirm (idempotency) |

**Indexes:** `{ expiresAt: 1 }` **TTL** (`expireAfterSeconds: 0`) — MongoDB deletes expired sessions automatically; `{ userId, status }`.

### `wallettransactions` (the ledger)
| Field | Type | Notes |
|---|---|---|
| `transactionId` | String | **unique** (`TXN-…`) |
| `userId` | ObjectId | indexed |
| `type` | `CREDIT` \| `DEBIT` | |
| `rewardType`, `currency`, `amount` | | |
| `source` | String | `DAILY_STREAK` |
| `streakDay` | Number | |
| `referenceId` | String | **unique**, `STREAK-XXXXXXXX` |
| `balanceBefore`, `balanceAfter` | Number | |
| `status` | `SUCCESS` \| `FAILED` | |
| `createdAt` | Date | |

### `auditlogs`
| Field | Notes |
|---|---|
| `event` | `STREAK_CLAIM_REQUEST`, `STREAK_CLAIM_SUCCESS`, `STREAK_CLAIM_REJECTED`, `STREAK_RESET`, `DUPLICATE_CLAIM`, `INVALID_CLAIM` (indexed) |
| `userId` | indexed |
| `details` | reason, requested vs real day, error code … |
| `ip`, `userAgent`, `createdAt` | from the request |

Writing an audit log can never break a claim (it is wrapped in try/catch).

## Seed data (`npm run seed`)

Idempotent (safe to run repeatedly): inserts `StreakConfig`, the 7 `StreakReward` rows (Day 1 +5 VEs, Day 2 +10, Day 3 +15, Day 4 ₹1 Amazon, Day 5 ₹2 Amazon, Day 6 +30 VEs, Day 7 ₹5 Amazon — "Ultimate Reward"), and two demo users with wallets (`demo@veloop.test` with 120 VEs, `demo2@veloop.test`).

## Inspecting a claim in MongoDB (mongosh / Atlas "Collections")

```js
// 1. the user
const u = db.users.findOne({ email: "demo@veloop.test" })
// 2. their claims, newest first
db.streakclaims.find({ userId: u._id }).sort({ claimedAt: -1 })
// 3. follow one claim to its ledger row and the wallet
const c = db.streakclaims.findOne({ userId: u._id }, {}, { sort: { claimedAt: -1 } })
db.wallettransactions.findOne({ transactionId: c.transactionId })   // balanceBefore -> balanceAfter
db.wallets.findOne({ userId: u._id })                               // final balance
// 4. what the security diary saw
db.auditlogs.find({ userId: u._id }).sort({ createdAt: -1 })
// 5. the cycle state
db.streakcycles.find({ userId: u._id }).sort({ cycleNumber: 1 })
```

## Cycle approach (documented choice — spec section 59; confirmed by the Admin, 30 Nov 2026)

Each 7-day run is a `StreakCycle`.
- **First visit:** a cycle is created with `lastClaimedDay: 0` → Day 1 is claimable immediately.
- **Claim Day N:** `lastClaimedDay = N`, `nextClaimAt` (`+ claimIntervalHours`) and `windowEndsAt` (`+ claimWindowHours`) are set from the config.
- **Missed window** (Admin: "if the user misses the 24-hour claim window, reset the streak to Day 1"; no midnight IST cutoff): the old cycle becomes `BROKEN`, a new cycle (`startReason: RESET`) starts at Day 1, immediately claimable.
- **Day 7 claimed** (Admin: "start a new cycle with Day 1 locked until the next 24-hour wait is completed"): the cycle becomes `COMPLETED`; the next cycle (`startReason: COMPLETED`) starts at Day 1 **locked until the completed cycle's `nextClaimAt`** (claim time + `claimIntervalHours`).
- **Both timings are configuration** (`StreakConfig.claimIntervalHours`, `claimWindowHours`), never constants in code.
