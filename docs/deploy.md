# Publish SNAPLINE on Vercel and the Express API on Render

Both services use the same GitHub repository, `Abhay2004Kumar/Snapline`, on branch `main`. Solo runs in the browser. Scores, level and volume stay on the device. The Express service hosts live rooms and the archived After You sessions, feedback and reporting. Each room lives in memory on one API instance. Restarting or redeploying the API ends active rooms.

## 1. Publish the deployment files

Run these commands in PowerShell from a checkout with dependencies installed. Check the staged file list before committing. Keep both local `.env` files out of Git.

```powershell
Set-Location D:\coding\Game_trial
git status --short --branch
git add -- apps/api/package.json apps/api/src/listen.ts apps/api/src/rooms.ts apps/api/src/rooms-local.ts apps/api/tests/rooms.test.ts
git add -- apps/web/next.config.ts apps/web/playwright.config.ts apps/web/src/app/RoomPanel.tsx apps/web/src/app/Snapline.tsx apps/web/src/app/TouchRide.tsx apps/web/src/app/snapline.css
git add -- apps/web/src/snapline/audio.ts apps/web/src/snapline/engine.ts apps/web/src/snapline/network.ts apps/web/src/snapline/run.ts apps/web/src/snapline/scene.ts
git add -- apps/web/tests/e2e/multiplayer.spec.ts apps/web/tests/unit/rooms.test.ts apps/web/tests/unit/snapline.test.ts
git add -- packages/contracts/package.json packages/contracts/src/room.ts packages/contracts/src/run.ts package.json package-lock.json render.yaml README.md docs/11-snapline.md docs/12-rooms.md docs/deploy.md
git diff --cached --stat
git commit -m "Add live SNAPLINE rooms and varied solo drone movement"
git push -u origin main
```

## 2. Deploy the frontend first

Open [Vercel New Project](https://vercel.com/new), import the repo and select `main` as the production branch.

| Setting | Value |
|---|---|
| Framework preset | Next.js |
| Root Directory | `apps/web` |
| Include files outside the root directory in the Build Step | Enabled |
| Node.js | `22.x` |
| Install command | Leave the override off for npm workspace detection |
| Build command | `npm run build` |
| Output directory | Next.js default |
| Environment variables | Leave empty for this first deploy |

Click **Deploy**. Copy the stable HTTPS production origin, without a trailing slash or path. Use the same hostname when opening the app. A preview URL will not match the API's write-origin check. Vercel needs access to `packages/contracts` and the root lockfile. See [Vercel monorepos](https://vercel.com/docs/monorepos) and [build settings](https://vercel.com/docs/builds/configure-a-build).

## 3. Deploy the API

Open [Render](https://dashboard.render.com/), select **New → Blueprint**, connect the same repository and choose `main`. Use the root `render.yaml`. It defines one free Node web service. Supply the two values requested during setup.

| Render variable | Value |
|---|---|
| `WEB_ORIGIN` | The exact Vercel production origin, e.g. `https://your-project.vercel.app` |
| `MONGODB_URI` | The full connection value from `apps/api/.env` for the intended Atlas database, without quotes |

The connection string must name a dedicated database. The API rejects `admin`, `config`, `local` and `test`. Give the database user read/write and index creation access on the app database. The API creates indexes on startup and uses 30-day expiry indexes on its own collections. Use a separate production database if local data should stay isolated.

The [Blueprint](https://render.com/docs/blueprint-spec) sets Node `22.x` and runs from the repository root. For a manual Web Service, leave Root Directory blank, use the environment above plus `NODE_VERSION=22.x`, and copy these settings.

| Render setting | Value |
|---|---|
| Build command | `npm ci --omit=dev --workspace apps/api --workspace packages/contracts` |
| Start command | `npm run api` |
| Health check path | `/api/health` |

Use the port supplied by Render. The app binds to all interfaces on Render and loopback locally. Optionally set `REPORT_TOKEN` on Render only if enabling authenticated reports. Use a private random value with at least 32 characters. Set `PILOT_GROUP=pilot` only for pilot collection. Otherwise the API uses its existing development group.

Once Render creates the service, open **Connect → Outbound**. Add the service's [outbound IP ranges](https://render.com/docs/outbound-ip-addresses) to the [Atlas project IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/). If startup already failed, use **Manual Deploy → Deploy latest commit**. The API connects to Atlas before opening its port.

## 4. Connect the two services

Copy the actual Render HTTPS service origin. In Vercel, open **Project → Settings → Environment Variables**. Set `API_ORIGIN` for **Production** to that origin, for example `https://your-service.onrender.com`. Omit `/api` and any trailing slash. Keep database credentials and reporting tokens exclusively on Render.

Save the variable and redeploy production from the Vercel **Deployments** tab. Next.js uses this value for the `/api/*` rewrite and embeds its public origin in the game bundle. The browser connects directly to `wss://your-service.onrender.com/live` on the same API service. If the Vercel production domain changes, update `WEB_ORIGIN` on Render as well.

## 5. Verify

Open the same production URL on two devices. Create a room, join with its code, and start a match. Both devices should see the same countdown with opposite roles. A successful upgrade to `/live` appears as HTTP 101 in the browser Network panel. If the upgrade fails, check both origins and that the deployed API includes the room code. The HTTP checks below cover the API and rewrite separately.

```powershell
$web = (Read-Host "Vercel production origin").TrimEnd('/')
$api = (Read-Host "Render service origin").TrimEnd('/')
Invoke-RestMethod -Uri "$api/api/health" -TimeoutSec 120
Invoke-RestMethod -Uri "$web/api/health" -TimeoutSec 120
Start-Process $web
```

Both calls should return `ok = True`. A [free Render web service](https://render.com/docs/free) can take time to wake after 15 minutes of inactivity. If only the second check fails, verify `API_ORIGIN` and the Vercel redeployment. For `403 origin_denied` on writes, compare the browser's exact production origin against Render's `WEB_ORIGIN`.
