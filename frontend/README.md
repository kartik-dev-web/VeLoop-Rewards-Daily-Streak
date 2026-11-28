# VELoop Daily Streak — Frontend

React (Vite) UI for the Daily Streak. **It only renders state returned by the API** — streak, current day, reward amounts, card states, countdown, wallet balance and claim results all come from the backend. See the [root README](../README.md) for the full project overview.

## Run

```powershell
npm install
copy .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm run dev                # http://localhost:5173  (backend must be running)
```

| Script | Does |
|---|---|
| `npm run dev` | dev server (also shows the **DEV · server time** bar; it is compiled out of production builds) |
| `npm run build` | production build to `dist/` |
| `npm run lint` | oxlint |
| `npm run assets` | regenerate optimized WebP images from the supplied PNGs (optional — the WebPs are committed) |

## Structure

```
src/
├─ pages/DailyStreak, pages/Login
├─ components/   StreakHeader, HeroBanner, StreakStats, UltimateReward, RewardGrid, RewardCard,
│                Countdown, ClaimModal, CpaDemo, HistoryModal, WhyStreak, TrustFooter,
│                StreakLoader, StreakSkeleton, ErrorState, ResetBanner, AnimatedAsset
├─ hooks/        useStreak (load/refetch), useCountdown (server-time based), useClaim (claim state machine)
├─ services/     api.js (single Axios instance), streakApi.js, authApi.js — components never call Axios directly
├─ context/      AuthContext
└─ assets/       optimized reward artwork + an assetType → image map
```

## Rules this code follows
- **No business values in React.** No hardcoded streak/day/reward/balance; after every claim the whole page is re-fetched from `GET /api/daily-streak`.
- **Countdown is only a picture.** It counts down `nextClaimAt` relative to the backend's `serverTime` using `performance.now()` (never `Date.now()`); at zero it asks the backend again.
- **Bootstrap 5 + CSS Modules.** Bootstrap provides the container, `row`/`col-*` grid and utilities; CSS Modules provide the visual design. Breakpoints follow Bootstrap (`md` 768, `lg` 992).
- Dedicated mobile layout, interpolated tablet layout, desktop layout (320 → 1920 px).
- Subtle motion respects `prefers-reduced-motion`.
