# Low-level design · After You · Node.js + Express API

**0.6.0 · Phase 6 · [Verification](10-phase-6.md)** · [Review guide](../README.md) · [HLD](02-HLD.md) · [Game LLD](03-LLD-game.md)

## 1. Data boundaries

Gameplay works without telemetry. The story retains its local test recorder. A separate subscriber attaches an optional delivery channel on consent. A checkpoint is a browser save. A server checkpoint event records progress for analysis and cannot restore a game.

- **One run** starts on New Game and ends at the exit, confirmed restart or the reporting inactivity cutoff. Reloading a known run continues its session. A confirmed restart creates a new run ID.
- **One player estimate** is a randomly assigned consenting browser profile. Different browsers count separately. Shared browsers can undercount. Never use device fingerprinting.
- **Privacy default** is opt-in before the run. Declining leaves local play and voluntary feedback available. Opting out stops new events, drops pending data and clears the measurement identifier. Do not retroactively upload a pre-consent run. Explain the difference between local progress and reporting.
- Keep display, accessibility and audio preferences in browser storage. Keep the four knocks, intervals, wet route, seat, table entries, poses and photographs entirely local. Do not send raw input, poses, physics steps, exact GPU identifiers, emails or free-form event payloads. Explain the purpose of comments and ask players to omit personal details.
- Pilot retention is 30 days for raw events, sessions, player identifiers and feedback, measured from collection or last linked activity as appropriate. MongoDB TTL indexes handle cleanup. Read queries exclude expired records before physical deletion. Keep only non-identifying pilot aggregates beyond that window. Confirm retention and hosting log configuration before launch.

## 2. File and interface ownership

**Boundary.** Next.js lives in `apps/web` and renders only the frontend. The API is an independent TypeScript application under `apps/api`. The browser calls relative `/api/...` paths through a routing rule. Express is the sole HTTP application for these paths.

| Implemented repository path | Role |
|---|---|
| `apps/web/src/lib/api.ts` | Subscribe to committed transitions, remember consent per run, send bounded batches, retry and revoke |
| `apps/web/src/components/interface/Pilot.tsx` | Consent, voluntary feedback, explicit linking and acknowledgement |
| `apps/web/src/app/dashboard/page.tsx` | UTC range, private operator token held in page memory and aggregate charts |
| `packages/contracts/src/index.ts` | Shared types, strict Zod schemas, allowed fields and measurements |
| `apps/api/src/app.ts` | Express factory, middleware, JSON limits, authentication and HTTP errors |
| `apps/api/src/config.ts`, `listen.ts`, `server.ts`, `local.ts` | Server-only configuration, loopback listener, configured database or disposable replica, shutdown |
| `apps/api/src/db.ts`, `check.ts` | Prisma 8 TypeScript contract and client, MongoDB driver, index setup and read-only diagnostics |
| `apps/api/src/service.ts` | Cookie lookup, session ownership, unique writes and revocation |
| `apps/api/src/report.ts` | Projection of runs, attempts, abandonment and separate feedback groups |

**Request pipeline.** Attach a request ID, set no-store for private responses, enforce origin on writes and apply a shared rate limiter. Match the router and apply the endpoint-specific JSON limit before parsing. Check the required identity, validate the DTO and invoke the service. Return a structured 404 for an unmatched path. Install the Express error handler last. Do not trust forwarded identity headers from callers. Stateless instances must be able to serve consecutive requests from the same user.

**Repository operations.** Player lookup by credential digest, create player, find-or-create owned run, load owned session, append event if absent, list ordered events for bounded cohort, and insert feedback if absent. Return domain records and explicit duplicate/conflict results. Never return ORM objects or database error text directly to the browser.

## 3. HTTP contract

All timestamps stored by the server are UTC. Client elapsed values are nonnegative integer milliseconds of active simulation time, capped at 24 hours per pilot run. Use request schema version 1 and reject unknown fields. Require HTTPS in production, same-origin mutation requests, bounded bodies and rate limits. Use a server-issued opaque random measurement credential in a Secure, HttpOnly, SameSite cookie and store only its lookup digest. A run ID by itself never authorizes a write. Locally, HTTP loopback uses the ay_local cookie without Secure. An HTTPS origin selects __Host-ay with Secure. GET /api/health reports listener availability. The proxy destination is resolved at build time.

| Operation | Request | Successful outcome | Failure behavior |
|---|---|---|---|
| POST `/api/sessions` | version, runId (UUID), chapter revision, build ID, analyticsOptIn = true | 201 new or 200 existing owned session with public sessionId. Set cookie when needed. | If the old measurement identity is gone, keep playing locally. Never reassign an existing run to a new visitor. |
| POST `/api/analytics` | version, sessionId, events[1..20], ≤ 32 KiB | 200 with accepted and duplicate event IDs. A retry of the same payload is successful. | Validate entire batch before writing. A partial database failure returns 503. Retry the same IDs. |
| POST `/api/feedback` | version, submissionId (UUID), optional owned sessionId, enjoyment and difficulty integers 1–5, optional favorite puzzle, wantsAnother boolean, performance choice and comment ≤ 500 characters. ≤ 4 KiB. | 201 stored or 200 duplicate. Display receipt only after acknowledgement. | Keep the draft on failure. Permit standalone feedback without analytics. Never silently attach an unrelated run. |
| GET `/api/reports/summary` | Authorized operator identity, UTC from/to within pilot retention and allowed cohort | 200 aggregate counts, denominators, durations and ratings. Set Cache-Control to private, no-store. | 401 missing operator session, 403 insufficient access. An analytics cookie never authorizes reports. |
| DELETE `/api/sessions` | Explicit opt-out, same origin, current cookie | 204 clears the cookie and disables its lookup. Stop client collection immediately even if offline. | Retry revocation on next connection. Historical pilot records age out under the stated retention policy. |

For all routes use 400 for invalid payload, 401 for missing required identity, 403 for invalid origin, 404 for unavailable or unowned session, 409 for conflicting reused IDs, 413 for oversized bodies, 415 for wrong content type and 429 with retry guidance for throttling. Responses expose a safe error code and request ID. Never log credentials or comment bodies.

**Delivery.** Make session registration single-flight per run. Stage events in memory while opening. Flush every 5 seconds, on 10 queued events, at a checkpoint and best-effort on page hide. Keep at most 100 pending events. Prefer completion and checkpoint events over repeated diagnostics. Retry network failures, 429 and 5xx with bounded backoff, honoring Retry-After. Drop invalid batches with a diagnostic counter. Progress remains local during an outage. Closing the tab may lose unsent metrics. Never treat an attempted flush as a confirmed save.

## 4. Event vocabulary and counting rules

Envelope fields are eventId (UUID), type, activeMs, payload and the session ID inherited from the batch. For stable milestones use a logical event key per session as well as the event ID. Store each milestone once, including on resume. Order for reporting by activeMs, then event precedence and eventId for ties. Use maximum activeMs seen to avoid time regression after restoring an older save.

| Type | When to emit | Allowed payload beyond envelope |
|---|---|---|
| `game_started` | Once on first control of a new run | entry quality tier |
| `game_paused` | Edge into pause | reason = menu, blur, hidden or lockLost |
| `puzzle_started` | First deliberate interaction with each puzzle | station |
| `puzzle_attempted` | A committed test of an unsolved station | station, attemptId only |
| `puzzle_completed` | First legal dry route, successful duet or valid proof insertion | station, attemptId |
| `puzzle_failed` | Committed test ends unsuccessfully | station, attemptId, reason enum |
| `hint_requested` | Player asks to reveal a hint | station, tier 1 or 2 |
| `player_stuck` | Once per unresolved station after ≥ 90 active seconds without progress **and** ≥ 3 failed tests there | station, failureCount, interval bucket. This is an assistance signal only. |
| `player_restarted` | Confirmed New Game in an incomplete run | lastCheckpoint |
| `checkpoint_reached` | First committed milestone | checkpoint |
| `game_completed` | Landing crossing or final inside answer on the first playthrough | final activeMs |
| `feedback_submitted` | Server derives from a successfully saved linked receipt | submissionId. No comment text in events. |

**Measurement details.** The station field is restricted to `runner`, `duet` or `portrait`. For the runner count one attempt on the first invalid prefix or successful fourth step. A correction starts a fresh attempt at the next verdict. For the table count Play on a fully assigned phrase. For the portrait count each shutter squeeze on a valid floor mark. Carry the successful proof's attempt ID through insertion. Discarding a good proof is exploration. Track failures only for blocked paths, incorrect duets or invalid framing using those three broad reasons. Hint requests, stepping back, preview scrubbing and incomplete input are free. Retaking after credits generates no new session or events. Never transmit the signature, gaps, selected camera beat, role or ending.

For interrupted sessions, record a coarse `session_active` heartbeat at most once per 60 active seconds, containing only activeMs and the last checkpoint. This bounds duration uncertainty when a tab disappears. The two extra events support attempts and duration. Disable them together with all optional telemetry. For linked feedback, derive the event from the receipt at read time so a second write cannot double-count it.

## 5. Logical Prisma / MongoDB schema

The [Prisma 8 MongoDB connector](https://www.prisma.io/docs/guides/upgrade-prisma-orm/mongodb) is Early Access. Version 8.0.1-ea.0 uses a TypeScript contract with the 8.0.1 framework. The ORM creates and reads player and session records. The shared MongoDB driver handles index creation, projection, event and feedback inserts, monotonic updates and revocation.

| Collection | Fields | Indexes |
|---|---|---|
| ay_players | playerKey, digest, createdAt, expiresAt | Unique playerKey and digest |
| ay_sessions | sessionId, runId, playerKey, group, buildId, chapterRevision, startedAt, lastSeenAt, expiresAt | Unique sessionId and runId, group with startedAt, playerKey with startedAt |
| ay_events | sessionId, eventId, dedupeKey, type, activeMs, payload, receivedAt, expiresAt | Unique sessionId with eventId and sessionId with dedupeKey, sessionId with activeMs |
| ay_feedback | submissionId, optional sessionId, group, version, ratings, favoritePuzzle, wantsAnother, performance, comments, createdAt, expiresAt | Unique submissionId, group with createdAt, sessionId |

All four collections have a TTL index on expiresAt. The player deadline extends on a new linked run. Events share the run deadline. Feedback expires independently 30 days after submission. Revocation removes the credential row immediately. Prior runs keep the random player key until they expire. A scheduled TTL sweep can run after the deadline. Validate physical expiry on the hosted cluster before launch.

**Projection strategy.** At 20–30 participants calculate session status, latest checkpoint, duration, end time and puzzle summaries from accepted events on demand. Avoid maintaining the same completion fact in three records. Update lastSeenAt monotonically on accepted activity. For one-shot events use a key such as `puzzle_completed/duet`. For repeatable actions use the event ID. A reused ID with conflicting content fails. Event insertion must rely on a [database uniqueness constraint](https://www.mongodb.com/docs/manual/core/index-unique/), including concurrent retries. Revocation removes the document so null credentials cannot collide. Feedback totals come directly from receipts.

**Compatibility checks.** The integration suite starts a one-member replica set. A separate read-only check runs against the configured MongoDB service. Hosted preview, operator identity and backup restoration remain release tasks.

## 6. Dashboard definition

The selected cohort contains only runs started in the chosen UTC range for the server-assigned group. Set PILOT_GROUP to pilot for the observation environment. The default group is development. Show denominators, sample size, collection gaps and date range. Display an em dash for an empty denominator.

| Metric | Calculation |
|---|---|
| Unique players | Distinct playerKey with game_started. Label as an estimate of browser profiles. |
| Start-to-finish | Distinct started sessions with game_completed divided by distinct started sessions |
| Mean duration | Mean maximum activeMs of closed sessions. Separate completed, restarted and inactive sessions. Show median completed time beside the 10–15 minute target. |
| Puzzle completion | Sessions completing each station divided by sessions starting it. Show reach relative to all starts too. |
| Attempts | Distinct attempt IDs per started station, averaged over those starts. Break out completed and incomplete runs. |
| Hints | Sessions requesting a hint divided by station starts for that station. Also show total requests by tier. |
| Abandonment | Incomplete, non-restarted runs with no accepted activity for 24 hours grouped by highest milestone. A later resume reopens the run. Separate unknown or missing data. |
| Enjoyment and demand | Histogram, mean enjoyment, difficulty, favorite station, number of responses and share saying yes among those answering wantsAnother. Separate standalone responses. |

**Interpretation.** A player makes two blocked paths, succeeds on the third, completes the duet and leaves before taking the release. Their run has three runner attempts and Answered as the last checkpoint. After 24 hours it contributes to estimated abandonment at Answered. Resuming and finishing changes the classification. Declined analytics and network loss create sampling bias. Verify suspected difficulty with observation and comments.

## 7. Service verification and deployment checklist

- **Express tests** exercise the injected app using Supertest and Vitest without opening a production listener. Test each mounted path, JSON limit, error mapping and operator authorization directly and through the preview rewrite. Reuse the frontend DTO fixtures. Reject attempts to attach a knock sequence, a position or an image to an event.
- **Contract tests** reject unknown event types, oversized arrays, extra payload keys, invalid ratings, invalid credentials, foreign sessions and stale consent. Verify that a declined run makes zero analytics requests.
- **Integration tests** exercise duplicate and partial retries, out-of-order events, simultaneous opens, repeat feedback, null credentials after revocation, cleanup of dependent data and service outage during an exposure.
- **Report fixture** uses two players and three started runs. One finishes, one restarts and one is inactive at Answered. Expect two profiles and 1/3 completion. Resume the inactive run to get 2/3 and zero inactive. Replay every event twice with unchanged totals.
- **Browser tests** submit standalone and linked feedback, verify draft retention on error, reject unauthenticated dashboard requests and confirm the private report updates once.
- **Production boundaries** keep DATABASE_URL, session configuration and operator credentials in the Express deployment only. Keep the Next.js deployment free of these secrets. The local report endpoint checks a random bearer secret. Before public deployment use an established operator identity provider or deployment access control with server-side allowlisting. Disable the dashboard until authorization is configured. Review [OWASP REST guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) and [session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) at implementation. Test origin rules and restore a preview backup before the first public pilot.
