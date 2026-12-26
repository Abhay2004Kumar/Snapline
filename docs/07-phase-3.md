# After You · The wet runner

**Build 0.3.0 · 25 December 2026** · [Play locally](http://127.0.0.1:3000/) · [Controls](../README.md) · [HLD](02-HLD.md) · [Game LLD](03-LLD-game.md)

## Play without spoilers

1. Choose **Begin the story**. Tap wood and brass in any order, four times. Use the buttons or keys 1 and 2. Try **Replay**, **Clear** or **Even spacing** before entering.
2. Walk with WASD. The centre thread leaves the carpet unmarked so you can explore, read Mum’s letter and inspect the photograph. V looks down or ahead. On the doormat, take a small sideways step while looking down.
3. Step on one side of each row or pick a guided step with 1 or 2. Watch the untouched side. If something blocks the guest, step back or press Z. R resets the path. H cycles through two optional clues.
4. Walk through the middle of the open doorway. Pay attention to both chairs and the cloth. Press B to see your knock again. The preview ends here.
5. Refresh to check the restored chair. To try a new pattern, pause with P and choose **Restart chapter**. Confirmation clears this browser’s saved chapter.

The current preview is silent. Sound delivered no usable local audio files after the download and recovery attempts. Door light, material symbols, text and animated geometry carry the clues. No microphone, camera, account or backend is needed.

[![The door and Mum’s note](phase-3/landing.png)](phase-3/landing.png)

[View the hallway](phase-3/hall.png) · [Inspect the two prints](phase-3/prints.png) · [See the dining room reveal](phase-3/dining.png)

These screenshots come from the production build running in Chrome at 1366 × 768.

## Implementation

All source paths below start in `apps/web/`. This phase keeps the existing Next.js, React Three Fiber, Rapier and Zustand dependencies. The manifest and workspace lockfile identify build 0.3.0. The separate Node.js + Express backend remains scheduled for Phase 6.

| Files | Responsibility |
|---|---|
| `src/game/guest/signature.ts`, `src/game/puzzles/runner.ts` | Pure knock and carpet rules with no rendering dependency |
| `src/game/progression/story.ts`, `src/game/progression/checkpoints.ts` | Fixed ticks, route commits, guarded local saves and a test recorder |
| `src/game/player/Player.tsx`, `src/game/player/input.ts`, `src/store/gameView.ts` | Actual walking, guided movement, camera framing and controls |
| `src/game/environment/Hall.tsx`, `src/game/environment/hallModel.ts`, `src/game/environment/Guest.tsx` | Lighting, footprints, opening, dining room and seat animation |
| `src/game/physics/hallBounds.ts`, `src/game/interactions/resolve.ts` | Change the collision boundary and remove the closed door target after success |
| `src/components/game/GameLoader.tsx`, `src/components/interface/Chapter.tsx`, `src/components/interface/GameOverlay.tsx`, `src/app/chapter.css` | Restore before entry, render cues, pause and confirm restart |

Rapier resolves physical contacts. The path rule uses the resulting position and also accepts guided choices. Keeping this rule independent of collision callbacks lets the tests enumerate every route and gives both input methods the same verdict. A single scene clock drives the chair, fabric and visual reply. A small deforming mesh keeps the two pressure marks in predictable positions on the linen.

<details>
<summary>Route spoilers and acceptance checks</summary>

| Wet choices | Expected result |
|---|---|
| Left first | Blocked. Undo restores the empty path. |
| Right then left | Blocked. Undo preserves the first right step. |
| Right, right, left, left | Right chair moves |
| Right, right, right, right | Left chair moves |

All 16 knocks work. Only two of the 16 wet paths work. A fourth legal stamp saves the occupied side through the route. Entering the room plays the reveal. Refresh after the fourth stamp restores a settled chair even if the player had yet to walk through the doorway. A partial or broken path resumes at the entrance. Restoring never records a new completion.

</details>

## Reproduce the checks

Run from the repository root in PowerShell with Node 22.18, npm 11 and Chrome. Install dependencies and Playwright Firefox once. Stop an old preview before rebuilding.

```powershell
npm.cmd ci
.\node_modules\.bin\playwright.cmd install firefox
npm.cmd run check
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run start --workspace apps/web -- --hostname 127.0.0.1 --port 3000
```

The browser suite starts a production server on port 3188. Set `$env:E2E_PORT` to another free port if necessary. Keep the preview on port 3000 for the benchmark. In another terminal run `npm.cmd run benchmark --workspace apps/web`. Set `$env:BENCH_ROUTE="hall"` to repeat the earlier walking workload.

| Check | Result |
|---|---|
| Strict TypeScript, ESLint with zero warnings and Next.js production build | Passed |
| Vitest | 20 passed across five files. Includes G01 and G02, backtracking, replay gaps, one completion, restore and storage errors. |
| Playwright | 22 passed, 11 each in Chrome and Firefox. Includes the previous exploration and graphics recovery checks, guided choices, walking, both outcomes, saving, restart and preservation of unknown data. |

The initial browser run matched both the save warning and the Next.js navigation alert. The test now identifies the warning by its text. The replay test also checks the interval between pulses so starting a second replay cannot interrupt the first.

## Integrated graphics sample

The production preview ran locally at 1280 × 720 on an Intel Core i7-12650H with 16 GiB of RAM. Chrome reported Intel UHD through ANGLE. Firefox gave a generalized Intel HD label. Each headless browser entered a new knock, warmed up for two seconds, then sampled animation frame callbacks over ten seconds including four guided steps, walking through the doorway, the right chair moving and the automatic reply.

| Browser | First scene callback | Bytes transferred | Median interval | p95 | Intervals above 100 ms |
|---|---:|---:|---:|---:|---:|
| Chrome 139.0.7258.155 | 851 ms | 1,890,923 | 6.90 ms | 7.10 ms | 1 |
| Playwright Firefox 162.0.1 | 990 ms | 1,890,923 | 6.94 ms | 6.96 ms | 2 |

These single samples include brief stalls. Their cause has yet to be isolated. The first callback marks the 3D landing. Callback intervals do not measure displayed frame rate. The longer three-run performance test, quality settings, power-mode recording and cold network test in the HLD remain open.

## Troubleshooting and remaining review

- **No step appears.** Return to the next unmarked row and choose a side. The middle thread, outer floor and later rows do not advance the puzzle. Use R to return to the start.
- **Doorway feels blocked.** Check for the open-door message. Move to the centre and face the table. A completed path cannot be undone.
- **No landing after reload.** A valid checkpoint resumes automatically. Restart from pause to replace it. If another tab changed the save, reload to pick up its version. With browser storage disabled the chapter still plays until you close or reload it.
- **Pending acceptance.** The wood, brass and chair effects could not be downloaded. Test audible playback once they are available. Observe three first-time players without coaching and record whether at least two predict the next dry print. No observation results are available yet. Phase 4 starts with the table duet.
