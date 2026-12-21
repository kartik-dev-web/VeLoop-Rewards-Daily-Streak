# Deployment

Recommended (spec section 106): **MongoDB Atlas** (database) · **Render / Railway** (backend) · **Vercel / Netlify** (frontend).
Use **your own** accounts and cluster — never company/production credentials (spec section 105). The live frontend must talk to the live backend.

Order matters because each piece needs the previous one's URL: **Atlas → backend → frontend → set the frontend URL on the backend (CORS)**.

## 1. Database — MongoDB Atlas
1. Create a free cluster (Atlas free tiers are replica sets, which the claim transactions require).
2. **Database Access:** create a database user. **Network Access:** allow Render's IPs, or `0.0.0.0/0` for a demo.
3. Copy the connection string (`mongodb+srv://…`) and add the database name before the `?`, e.g. `…mongodb.net/veloop_daily_streak?retryWrites=true&w=majority`.
4. Seed the reward configuration once (from your machine, with `backend/.env` pointing at this cluster):
   ```powershell
   cd backend
   npm run seed
   ```
   This creates the streak config, the 7 rewards and the demo users. Set `DEMO_PASSWORD` in `backend/.env` first if you do not want the default dev password on a public demo.

## 2. Backend — Render (Blueprint included: `render.yaml`)
1. Push the repository to GitHub.
2. Render → **New → Blueprint** → select the repo. It reads `render.yaml` (root dir `backend`, build `npm install`, start `npm start`, health check `/api/health`).
3. When prompted, set the secret environment variables:

   | Variable | Value |
   |---|---|
   | `MONGO_URI` | your Atlas connection string |
   | `CLIENT_URL` | your frontend URL (fill in after step 3; comma-separate several, e.g. `https://my-app.vercel.app,http://localhost:5173`) |
   | `JWT_SECRET` | generated automatically (≥ 32 chars; production refuses to start with a shorter one) |
   | `NODE_ENV` | `production` (already set — this **removes the dev time-travel routes**) |

   Manual alternative (Railway, or Render without the Blueprint): root directory `backend`, build `npm install`, start `npm start`, same variables.
4. Wait for the deploy, then check `https://<your-api>.onrender.com/api/health` → `{"success":true,"serverTime":"…"}`.
5. Render's free tier **sleeps** when idle — open the health URL a minute before any demo.

## 3. Frontend — Vercel (or Netlify)
**Vercel:** New Project → import the repo → **Root Directory: `frontend`** → Framework: Vite (build `npm run build`, output `dist`) → Environment variable:

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://<your-api>.onrender.com/api` |

`frontend/vercel.json` rewrites every path to `index.html`, so refreshing `/daily-streak` works. **Netlify:** same settings; `frontend/public/_redirects` provides the equivalent rewrite.

## 4. Connect them (CORS)
Copy the deployed frontend URL into the backend's `CLIENT_URL` and redeploy/restart the backend. The API only accepts browser requests from the origin(s) listed there.

## 5. Verify the live deployment
- [ ] `GET <api>/api/health` returns `success: true`
- [ ] `<frontend>/login` loads; log in with the demo account
- [ ] Branded loader → skeleton → Daily Streak page (data from the API: balance, Day 1 *Claim Reward*)
- [ ] Claim Day 1 → ad demo → success → Day 2 shows a countdown; refresh keeps the state
- [ ] `POST <api>/api/dev/time-travel` returns **404** (dev routes are disabled in production)
- [ ] Postman: select the *Production* environment (set `baseUrl`) and run the collection. The `(dev)` steps are tolerated as 404; only Day 1 can be claimed live (wait ≥ 5 s between *initiate* and *confirm*, because the demo-ad minimum time is enforced by the server clock).

## Current deployment (verified 28 Nov 2026)

| | URL |
|---|---|
| Frontend (Vercel, root dir `frontend`) | https://ve-loop-rewards-daily-streak.vercel.app |
| Backend (Render, `render.yaml`) | https://veloop-daily-streak-api.onrender.com |
| Database | MongoDB Atlas development cluster, database `veloop_daily_streak` |

Checked from outside against the public URLs:

| Check | Result |
|---|---|
| `GET /api/health` | 200 |
| CORS preflight from the Vercel origin | `access-control-allow-origin` = the Vercel origin |
| CORS preflight from another origin | no `access-control-allow-origin` header (blocked) |
| `POST /api/dev/time-travel`, `POST /api/dev/time-reset`, `GET /api/dev/time` | **404** (dev routes are not mounted in production) |
| `GET /api/daily-streak` without a token | 401 |
| Security headers; `x-powered-by` | present; absent |
| Refreshing `/daily-streak` on the frontend | 200 (SPA rewrite works) |
| API URL baked into the frontend build | the Render URL above |
| Demo login against the live API | success |

**Troubleshooting seen during the first deploy:** the login page showed "Cannot reach the server" because the backend's `CLIENT_URL` still held the placeholder `http://localhost:5173`. A browser blocks cross-origin calls unless the API's `CLIENT_URL` contains the exact frontend origin (https, no trailing slash, no path). Fixing `CLIENT_URL` and letting Render redeploy resolved it. If it ever recurs: check the browser console for "blocked by CORS policy", and compare `CLIENT_URL` with the address bar.

## 6. Submission links to record (spec checklist)
GitHub repository · live frontend · live backend · MongoDB (development) database · demo credentials (`demo@veloop.test` + the password you seeded) · demo video (3–6 min: login, loader, skeleton, claim with ad demo, countdown, time-travel reset, cheat attempts failing, MongoDB records, mobile/tablet/desktop).

## Environment variable reference

| Where | Variable | Purpose |
|---|---|---|
| backend | `PORT` | HTTP port (Render sets it automatically) |
| backend | `NODE_ENV` | `production` on the server |
| backend | `MONGO_URI` | Atlas connection string (secret) |
| backend | `JWT_SECRET` | JWT signing key, ≥ 32 chars in production (secret) |
| backend | `JWT_EXPIRES_IN` | token lifetime, default `7d` |
| backend | `CLIENT_URL` | allowed frontend origin(s) for CORS |
| backend | `DEMO_PASSWORD` | optional, used only by `npm run seed` |
| frontend | `VITE_API_URL` | base URL of the API, ending in `/api` |
| backend | `FIREBASE_PROJECT_ID` | Firebase project id for "Continue with Google" (public value, not a secret). Empty = the endpoint answers 503 |
| frontend | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` | the public web config of the same Firebase project. Any one empty = the Google button is hidden. Build-time: redeploy Vercel after changing them |

### Setting up "Continue with Google" with Firebase (one time, any Gmail account works)
1. [Firebase console](https://console.firebase.google.com/) → **Add project** (name e.g. `veloop-rewards`; Google Analytics can stay off). The free *Spark* plan is enough.
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**, pick a support email, **Save**.
3. **Authentication → Settings → Authorized domains → Add domain:** the Vercel host (e.g. `ve-loop-rewards-daily-streak.vercel.app`, no `https://`). `localhost` is already allowed.
4. **Project settings (gear) → General → Your apps → Web (`</>`) → register app** and copy `apiKey`, `authDomain`, `projectId` from the config shown. Do **not** enable Firebase Hosting.
5. Render: add `FIREBASE_PROJECT_ID` = the `projectId`. Vercel: add `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, then redeploy both (Vercel without the build cache).
6. Test: open the live site → **Continue with Google**.

Troubleshooting: "Google sign-in is not enabled for this website address yet" = the site's host is missing under *Authorized domains*. "Your browser blocked the Google window" = allow pop-ups for the site. A token from a different Firebase project is rejected with 401, so the backend and frontend must use the same `projectId`.

Only `.env.example` files are committed. Never commit a real `.env`.
