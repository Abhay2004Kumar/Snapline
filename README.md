# SNAPLINE

Install dependencies with `npm.cmd ci` from the repository root. Run `npm.cmd run dev:rooms` and open [SNAPLINE](http://127.0.0.1:3000/). This starts Next.js and the local Express room service without MongoDB. For solo play alone, `npm.cmd run dev` also works.

**Multiplayer** supports 2–7 players. Pick the arena, choose **Multiplayer**, enter a call sign and create a room. Share the six-character code. On the same computer, use a second browser window and a different name to join. For separate devices, use the [deployed game](docs/deploy.md). Each round draws one skater. Everyone else flies a drone. Keep moving, hold Space to fire and press E to face the skater. On touchscreens use **Fire** and **Turn**. The host can start a rematch with a fresh draw.

**Solo** keeps the opening formation predictable. After the first approach, drones vary their speed and how they flank you on every run.

**Choose one of four levels.** Skybreak starts at 12 drones in 75 seconds. Zero Hour requires 22 in 60. Hold Space and steer alongside a drone. Release on cyan to cut it. Ramming a drone costs one shield and breaks your chain. Dash through it with Shift for a safe kill or jump over it with E. Circle multiple drones before releasing for a chain. Cut a charging drone to cancel its attack. Avoid the red lines and jump shock rings. Losing all shields ends the run.

Use A and D or drag the mouse to steer. S brakes and reverses. E or right click jumps. P or Esc pauses. The volume slider starts at 55% and remembers your setting. The [arena guide, design and test notes](docs/11-snapline.md) cover the implementation.

## After You · Archived game

**0.6.0 · Phase 6 · Chapter I**

**Mum always stood a little too far to the left in photographs. Tonight you find out who she was making room for.**

Chapter I is a first-person horror puzzle set in a rain-soaked apartment. An invisible guest can occupy only the gaps you give it. First you give it somewhere to walk. Then you teach it your private knock. Finally you decide which of you goes home.

Choose **Begin the story** and invent a knock. Once inside, look down at your shoes. For every wet step you take, watch what happens on the other side of the runner. Solve the path and walk through the open door. At the table, look for the rings that move. Take the cable release and compose a final portrait. You can review the proof before choosing which of you goes home. Listen for the guest’s breathing. It moves to the side you leave empty. Pulse symbols and captions keep every puzzle playable with sound muted.

| Control | Action |
|---|---|
| 1 / 2 | Knock on wood / brass outside, take a guided left / right step inside |
| B / Backspace | Replay the knock / clear it before entering |
| WASD | Walk freely |
| V | Look down at the two paths or look ahead again |
| Z / R | Undo one step or reset the unfinished runner |
| H | Cycle through two hints and hide them |
| Click in open space | Capture mouse for free look |
| Drag or arrow keys | Look without mouse capture |
| F | Focus the nearest visible object or cycle between objects in reach |
| E | Inspect an object or operate a nearby station |
| G | Move to the current station after the guest sits down |
| Tab, Shift+Tab, Enter | Navigate and activate controls in close-up views |
| I | Reread the letter after finding it |
| Esc or P | Pause and resume exploration. Esc closes inspection first. |
| Pause → Settings | Adjust picture quality, motion, contrast, text size and volume |
| Pause → Contact book | Review the knock, chair, duet and recovered photograph |
| Review my play time | Expand the first ending’s credits for a local breakdown by stage |

Your knock, letter progress and completed route stay in this browser. Reloading returns you to the latest checkpoint. Use **Pause → Restart chapter** to clear it after confirmation and try another path. After finishing, **Retake the last photograph** lets you play the other ending without replacing your original save. The [original physics probe](http://127.0.0.1:3000/probe) remains available.

## Optional pilot features

On the landing, **Share play statistics for this run** is off by default. This sends timing, progress and hint counts with a random browser ID. Turn sharing off in Settings. The knock, wet steps and photograph stay local. At the credits choose **Leave feedback** with or without play statistics. Only select **Include my play session** if you want the response linked.

## Run locally

From the repository root in PowerShell with Node 22.18 and npm 11, run `npm.cmd ci` once after cloning. Configure `MONGODB_URI` in `apps/api/.env` using the [example](apps/api/.env.example). Start Express and Next.js together in one terminal.

```powershell
npm.cmd run dev:all
```

Open [After You](http://127.0.0.1:3000/after-you) and check [API health](http://127.0.0.1:3000/api/health). Next.js forwards API requests to Express on port 4000. Logs are labeled **WEB** and **API**. Press **Ctrl+C** to stop both. On Windows, enter **Y** if prompted to terminate the batch job. If either process exits, the other stops too.

To play without MongoDB, run `npm.cmd run dev` for the frontend alone. Use `npm.cmd run api` for Express alone or `npm.cmd run db:check` to diagnose the database connection.

Open the [operator dashboard](http://127.0.0.1:3000/dashboard) with the REPORT_TOKEN from the API environment. See the [Phase 6 setup, test results and screenshots](docs/10-phase-6.md) and [Phase 5 performance results](docs/09-phase-5.md).

## Review in this order

| Document | What to review |
|---|---|
| [01 · Chapter and level design](docs/01-game-design.md) | Story, floor plan, player route, puzzle clues, solution and fault recovery |
| [02 · High-level design](docs/02-HLD.md) | System diagram, ownership, technology choices, browser risks, performance budgets and rollback |
| [03 · Game low-level design](docs/03-LLD-game.md) | Module paths, interaction, fixed steps, state transitions, formulas, checkpoints and test cases |
| [04 · Service low-level design](docs/04-LLD-services.md) | HTTP contracts, logical database schema, indexes, analytics, privacy and dashboard definitions |

Open Markdown preview in a Mermaid-capable viewer for the flow and sequence diagrams. Each diagram also has a prose explanation.

### Decisions already made

- The official title is **After You**. Build and test one milestone at a time.
- Build interactive horror puzzles. Keep legible clues, optional hints and recoverable mistakes.
- Budget for an everyday laptop with integrated graphics. Preserve legibility at every quality tier.
- Use Next.js only for the frontend and Node.js + Express for the backend. Keep the first chapter playable in the browser.

### Design choices to review

| Proposal | Why it matters |
|---|---|
| The guest can occupy only gaps the player leaves | The player can discover, test and finally exploit one unsettling rule. |
| Remember a four-tap knock locally | What the guest does feels personal without accessing a microphone or camera. |
| A portrait with two playable outcomes | The player can preview both consequences and commit deliberately. |
| One local save, opt-in reporting and no remote record of the knock | Completing the chapter remains possible offline once essential assets load. |

## The whole game in one pass

Invent a knock → leave an untouched path on wet carpet → watch an empty chair take someone's weight → play a duet with missing taps → follow the guest's steps in a photograph → choose who gets to leave.

The first route determines the occupied chair. The chair determines which beats belong to the guest. Its missing beats become footsteps across the final photograph. A player can rehearse the exposure and swap places before committing.

**Architecture in brief.** Next.js serves the frontend in `apps/web`. React Three Fiber, Rapier and pure TypeScript rules run locally. Zustand publishes selected UI state. A separate Node.js + Express app in `apps/api` owns sessions, analytics, feedback, reports, Zod validation and Prisma access to MongoDB. A same-origin rewrite forwards API requests. The proposed hosting setup uses two independent Vercel projects.

## Milestones and exit criteria

Estimates assume one experienced full-time engineer, a compact level, reuse of modular art and no pre-existing code. These are planning ranges, in working days, subject to a new estimate after the first puzzle and the first art benchmark.

| Phase | Estimate | Deliverable and exit criterion | Status |
|---|---:|---|---|
| 0 · Plan | — | Story, dependency graph, HLD, LLD, tests and review decisions available | Complete |
| 1 · Foundation | 2–4 | One working 3D test hallway, production build, supported and unsupported paths, initial browser measurements | Implemented |
| 2 · Player | 3–5 | Walk, look, collide, focus and inspect. Blur and pause recover without stuck input. | Implemented |
| 3 · Runner | 4–7 | Invent a knock, discover the second set of prints, recover and see the correct chair move. | Playable, directional cues added in Phase 5. Observation pending |
| 4 · Full chapter | 7–12 | Six connected spaces, duet, archive, last portrait, both endings, safe checkpoints and a timed first playthrough | Playable, first-time player timing pending |
| 5 · Polish | 10–20 | Original coat GLB, stairwell endings, lighting, spatial audio, accessibility, menus and laptop measurements | Playable and measured. Occasional stalls and missing recorded effects remain |
| 6 · Services | 5–9 | Express API, connector check, consent, telemetry, feedback and authorized reports tested through preview routing | Implemented and tested locally. Hosted verification remains |
| 7 · Pilot release | 2–4 | Landing with genuine screenshots, HTTPS release, rollback rehearsal and production smoke tests | Pending |

The ranges total **33–61 working days** before pilot feedback. Phase 3 is about **9–16 days** from the start of implementation. Art production, unfamiliar tooling, recruiting and iteration can extend the schedule. Run a small observation session at Phase 3 and another at Phase 4. Reserve the 20–30 player cohort for the polished build. Do not wait until release to discover whether players recognize how they taught the guest.

### First technical milestone · Phase 1

See the [Phase 1 results and reproduction steps](docs/05-phase-1.md). The 3D hallway is an early environment study. The final room layout, models, lighting and sound remain subject to playtesting.

### First playable milestone · Phase 3

- [x] A new player can choose four knocks and see and hear their chosen order played back.
- [x] Stepping onto wet carpet leaves a dark footprint and a separate dry impression. A blocked path has a clear recovery cue.
- [x] Both valid routes seat the guest at the correct side. Sound-off and guided controls preserve every clue.
- [x] Refresh after seating restores the original knock and occupied chair. Blocked storage keeps the run playable.
- [x] Tests G01–G02 and applicable browser recovery checks pass. The test event recorder counts exactly one runner completion.
- [ ] Observe three new players. Target at least two predicting where the next dry print will appear without coaching. If they only notice the chair moving, improve the imprint during the polish pass.

### Full chapter acceptance · Phases 4–7

Both endings must be reachable before commitment. The chosen outcome must remain completable after any recoverable mistake, from every checkpoint and during an API outage after loading. Test actual input and playback on the reference laptop in Chrome and Firefox. Compare median first-time completion against 10–15 minutes, report the sample size and investigate drop-off using observation and feedback. A fast expert run is not evidence of first-time pacing.

## Next review · Phase 6

[Play Chapter I](http://127.0.0.1:3000/after-you) and review the [pilot report](http://127.0.0.1:3000/dashboard). The default cohort is development. Automated test data lives in a disposable database. The target of 10–15 minutes still needs first-time observations. The next milestone is a separate release review covering hosted access, backup restoration, remaining hitches and recorded sound assets.

## What was verified in planning

A standalone check of the proposed rules found two legal paths among 16 possible wet routes. For each of 16 knock patterns and both chair positions, exactly one of the 81 possible table arrangements works. That covers **2,592 duet cases**. Across **256 shutter and pose cases**, 48 let you go, 64 let the guest go, 112 overlap and 32 hide the guest. Both endings remain available for all 32 valid histories. These counts validate the formulas only. They say nothing yet about perceived difficulty or fear.

The Express API and MongoDB are integrated. Public deployment remains on the roadmap.
