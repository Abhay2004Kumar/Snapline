# After You · Phase 6

**Chapter I · 0.6.0 · 25 December 2026** · [Game](http://127.0.0.1:3000/game) · [Dashboard](http://127.0.0.1:3000/dashboard) · [HLD](02-HLD.md) · [Game LLD](03-LLD-game.md) · [Services LLD](04-LLD-services.md)

## Try a pilot run

1. Open the game on 127.0.0.1. A returning browser resumes its own checkpoint. Use a fresh browser profile to try a new run without erasing your save.
2. On the landing, optionally check **Share play statistics for this run**. Choosing four taps and entering the hallway starts the run. Declining keeps the chapter local. You can turn sharing off in **Pause → Settings** or at the first credits.
3. At the credits, open **Leave feedback**. Choose ratings, performance and whether you want another chapter. Comments and favorite puzzle are optional. For a consenting run the additional **Include my play session** choice links this response. A connection error leaves the form editable. A receipt appears only after Express acknowledges the submission.
4. Open the dashboard. Read the local `REPORT_TOKEN` value from `apps/api/.env` privately, enter it and select **View report**. Choose a time period and **Refresh**. **Lock** clears the displayed report and in-memory token. The token belongs to the operator. Do not give it to players.

[![Aggregate dashboard populated by automated tests](phase-6/dashboard.png)](phase-6/dashboard.png)

The screenshot uses synthetic runs in a disposable database. The seven-second result is scripted. Human first-time completion and the 10–15 minute target remain unmeasured.

<details>
<summary>Credits feedback form with ending spoilers</summary>

[Open the feedback screenshot](phase-6/feedback.png). The credits scroll to the submission controls on shorter displays.

</details>

## Runtime and dependencies

Next.js stays in `apps/web`. Its [rewrite](../apps/web/next.config.ts) forwards relative API paths. Express 5 in `apps/api` is the HTTP service. Zod validates the [shared contract](../packages/contracts/src/index.ts) server-side. The frontend imports only its types. The game subscriber exposes a restricted vocabulary and never serializes the story store.

Prisma handles player and session registration and ownership checks. The MongoDB driver shares Prisma’s client for TTL indexes, atomic event inserts, feedback receipts and aggregate input queries. The [TypeScript contract](../apps/api/src/db.ts) uses the [Prisma 8 MongoDB connector](https://www.prisma.io/docs/guides/upgrade-prisma-orm/mongodb) pinned at 8.0.1-ea.0. Its Early Access status makes connector regression tests important before upgrades. No Prisma 6 generation or database-wide schema push is required.

The [Express factory](../apps/api/src/app.ts) accepts a store and configuration. [Service methods](../apps/api/src/service.ts) enforce ownership, deduplication and revocation. The [report projection](../apps/api/src/report.ts) calculates results from accepted data. Comments, individual browser IDs and raw events do not appear on the dashboard. Linked and standalone responses have separate denominators. Report dates apply to session starts and feedback submission times. The query covers the configured group only.

## Configuration and local launch

Use Node 22.18 and npm 11 on Windows. Commands start at the repository root. For a fresh checkout install dependencies and the Playwright Firefox binary. Use installed Chrome for the other browser. Stop running instances before replacing dependencies or rebuilding.

```powershell
npm.cmd ci
.\node_modules\.bin\playwright.cmd install firefox
if (-not (Test-Path apps/api/.env)) { Copy-Item apps/api/.env.example apps/api/.env }
```

The [example environment](../apps/api/.env.example) contains placeholders. For this workspace the existing MongoDB URI was copied to the ignored backend environment, and a random operator token was generated there. The original frontend environment was left intact. Change backend settings in the API file, since later edits to the frontend copy do not change the backend. On a new installation populate the API file directly. Keep all credentials out of the Next.js deployment.

| Variable | Scope and behavior |
|---|---|
| MONGODB_URI | API only. Supply a dedicated database path with permission to read, write and create indexes. The configured service adds indexes only on ay_players, ay_sessions, ay_events and ay_feedback. |
| REPORT_TOKEN | API only. Use an independently generated secret of at least 32 characters. Omission disables access. Generate a new value locally with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` when needed. |
| PORT and WEB_ORIGIN | API defaults to loopback port 4000 and accepts writes from http://127.0.0.1:3000. Include no trailing slash. |
| PILOT_GROUP | Defaults to development. Explicitly set pilot only for the observation environment. |
| API_ORIGIN | Optional frontend build setting. The default destination is http://127.0.0.1:4000. Rebuild the frontend after changing it. |

Start the API in the first terminal. The connection check issues a ping and read-only lookup. Startup creates missing indexes.

```powershell
npm.cmd run db:check
npm.cmd run api
```

Use `npm.cmd run api:local` instead for an isolated, disposable MongoDB replica set. The first run downloads a MongoDB binary. The local data is temporary. The same operator and origin settings apply.

In a second terminal run the production frontend.

```powershell
npm.cmd run build
npm.cmd run start --workspace apps/web -- --hostname 127.0.0.1 --port 3000
```

## Testing and evidence

Stop the regular API before running the pilot suite because the test service owns port 4000. It refuses to reuse a running server. The browser tests use a separate Next.js instance on 3188. Run the suites sequentially.

```powershell
npm.cmd run check
npm.cmd run build
npm.cmd run test:pilot
npm.cmd run test:e2e
```

| Check | Observed result |
|---|---|
| Frontend | TypeScript, zero-warning ESLint, 30 unit tests and Next production build passed. The 20 static JavaScript files checked contained neither configured secret. |
| Game regression | All 30 browser tests passed across Chrome and Firefox in 3.7 minutes. Both endings, recovery, audio, Low graphics and keyboard-only play remain available. |
| Express and MongoDB | API TypeScript and six tests passed. Supertest and Vitest used a real single-node MongoDB 7.0.24 replica. Tests covered origin, payload size and type, consent, session ownership, duplicate races, conflicting retries, report authorization, cohort math, rate limiting and expiry. |
| Data lifecycle | The local test moved all four related records past their deadlines, then observed automatic removal from all four collections. The sweep was accelerated only on the disposable replica. |
| Pilot end to end | Six cases passed across Chrome and Firefox through the production Next rewrite. They covered no requests on decline, draft retention on 503, linked and standalone feedback, event ID reuse on retry, all three puzzle totals, dashboard denial and access, session recovery and cookie revocation. |
| Configured database | Read-only ping and Prisma lookup succeeded. Startup created or verified the application indexes. A read-only inspection found seven application uniqueness constraints and four TTL indexes. No synthetic player records were submitted there. |
| Local preview | Game, dashboard shell and health returned 200. The summary returned 401 without credentials and 200 with the operator token and private no-store headers. |

## Failure recovery and remaining checks

- If the game works but reporting fails, check the API health route, exact browser origin and port. localhost and 127.0.0.1 are different origins. A 401 on a protected report is expected without an operator token. A 403 indicates an incorrect or missing configured token or a disallowed write origin.
- If the database check fails, check the database name, DNS, network allowlist and account permissions. If an index build fails, inspect the named collection for conflicting index definitions or existing duplicates before taking corrective action. Never paste the connection string into a report.
- Gameplay is independent of the API. Delivery uses a bounded in-memory queue with finite retries. Closing a tab, losing connectivity or reloading before an acknowledgement can leave gaps. Withdrawal stops the current client and clears its queued events. If the network is unavailable, revocation retries on reconnect or the next game visit. Previously collected data expires on schedule.
- The report secret and process-local rate limit are for local operation. Before public release, configure operator identity, HTTPS, shared throttling and separate deployment secrets. Check hosting logs, backups, restore procedures and cold starts. Review the [OWASP REST guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) and [session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). No public deployment was made.
- The [Phase 5 performance and audio limits](09-phase-5.md) remain open. The new performance question records a player’s experience. It does not measure GPU timing or diagnose a pause.
