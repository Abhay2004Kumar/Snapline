# After You · Chapter I

**Build 0.4.0 · 25 December 2026** · [Play locally](http://127.0.0.1:3000/) · [Controls](../README.md) · [HLD](02-HLD.md) · [Game LLD](03-LLD-game.md)

## First play

**If you completed the runner in 0.3.0**, open the game in the same browser and origin. You should return to the dining table. To start from the landing instead, pause and confirm **Restart chapter**.

1. Make a knock and enter. Watch the other side of the carpet as you walk. V looks down or ahead. The guided 1 and 2 keys automatically frame the footprints. H cycles between two hints and hidden.
2. Repair a broken path with Z or back up. Once the door opens, walk down the middle to the table. Wait for the chair to settle.
3. Press E at the table. Check the rubbing above each ring. Choose all four turns, then play together. A failed phrase keeps the choices editable.
4. Walk right from the table into the print cupboard. Examine the dates, then turn over the prints and take the release. Follow the marks through the opened slats.
5. Use the camera. Preview different beats, choose a floor mark and take a proof. Discarding it is free. Insertion is the commitment. Finish the last action at the door.
6. At credits, **Retake the last photograph** returns to the camera. A reload brings back the first ending even after a different retake.

G moves you to the current station if you lose your bearings. E or the on-screen button opens its controls. Tab and Enter work in close-ups. Esc backs out and P pauses. You can return to the room to move onto a mark manually. The shutter checks where the player is standing.

[![The four rings on the dining table](phase-4/duet.png)](phase-4/duet.png)

[Print drawer](phase-4/drawer.png) · [The brass sill](phase-4/sill.png) · [Camera preview](phase-4/camera.png)

<details>
<summary>Reproduction routes and ending spoilers</summary>

Start with wood, brass, brass, wood. Each row below is an independent full route. Both endings are reachable from either chair.

| Wet path | Guest | Duet | Shutter | Player | Final interaction |
|---|---|---|---|---|---|
| Right, right, left, left | Right | Wood, gap, brass, gap | 4 | Street | Open the door and walk out. A fifth pulse follows the knock. |
| Right, right, right, right | Left | Gap, brass, gap, wood | 3 | Home | Tap once. Three pulses come back. |

On the first route, beat 1 hides the guest and beat 2 overlaps a player on Street. Neither proof can be inserted. Discard, select beat 4 and stand on Street for the first ending. On retake, choose beat 2 and Home for the other ending.

[Review the proof](phase-4/proof.png) · [Street ending](phase-4/street.png) · [Home ending](phase-4/home.png)

</details>

## Implementation decisions

The frontend remains one Next.js workspace with the existing Three.js, React Three Fiber, Rapier and Zustand dependencies. No package or API was added. Phase 6 still owns the separate Express service. The [low-level design](03-LLD-game.md) lists module paths, world coordinates, station guards and save contracts.

- `apps/web/src/game/puzzles/duet.ts` scores an editable four-turn phrase. `apps/web/src/game/puzzles/portrait.ts` counts the actual submitted gaps up to the selected beat. This keeps camera rehearsal, exposure and save validation consistent.
- `apps/web/src/game/environment/Gallery.tsx` and `apps/web/src/game/environment/hallModel.ts` extend the existing 3D scene. The camera looks back along a parallel passage. This layout keeps the original hallway open and gives the portrait its own floor marks. The landing at the end is a separate set from the initial close-up.
- `apps/web/src/components/interface/Stations.tsx` uses native dialogs to preserve keyboard focus during deliberate choices. `apps/web/src/components/interface/Print.tsx` composes original illustrated coats, cuffs, curtains and rain from game state. No webcam, microphone or screenshot capture is used for the puzzle.
- `apps/web/src/game/progression/story.ts` owns the fixed-step sequence and the two final actions. `apps/web/src/game/progression/checkpoints.ts` reads both save versions. Before allowing a restore it recalculates the duet and proof. A retake suppresses writes and event recording.

## Reproduce the checks

Use PowerShell in the repository root with Node 22.18, npm 11 and Chrome installed. Install the dependencies and test browser once. Stop a previous preview before rebuilding.

```powershell
npm.cmd ci
.\node_modules\.bin\playwright.cmd install firefox
npm.cmd run check
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run start --workspace apps/web -- --hostname 127.0.0.1 --port 3000
```

For a focused rerun after building, use `npm.cmd run test:e2e --workspace apps/web -- tests/e2e/chapter.spec.ts`. Playwright uses port 3188. The separate preview uses 3000. Use the same host and port for save continuity.

## Phase 4 checks

Strict TypeScript, lint and the production build passed. Vitest passed all 25 tests in seven files. The new coverage includes the following checks.

| Test file under `apps/web/tests/` | What it verifies |
|---|---|
| `unit/finale.test.ts` | 2,592 duet arrangements with one solution per history. All 256 photograph combinations give 32 hidden guests, 112 overlaps, 48 Street outcomes and 64 Home outcomes. Every history supports both choices. |
| `unit/chapter.test.ts` | Station guards, incorrect duets, double submission, hidden and overlapping proofs, frozen exposures, save validation, reloads and preservation of the first result |
| `unit/movement.test.ts` | A real Rapier capsule is stopped at the archive, the gallery and the final door until each gate opens. |
| `unit/guest.test.ts` | Version 1 saves still load. A version 1 record with a conflicting version 2 progress field is rejected. |
| `e2e/chapter.spec.ts` | Correct a bad duet, develop two unusable proofs, discard them, walk out, retake and answer inside. A second route walks from the table through the archive, tests checkpoint recovery and finishes inside. |

The first extended walking test moved left after restoring the archive. The character faces the drawer on restore, so that input led into the back wall. The test now moves right down the gallery and waits for the camera prompt.

The final production run passed **26 of 26 browser tests** in 2.9 minutes, 13 each in Chrome and Firefox. The automated Street route timed navigation to `/game` through the first credits, including one incorrect duet and two discarded proofs. It took 13.50 seconds in Chrome and 13.92 seconds in Firefox. These are scripted checks with known answers and guided controls. The seven linked screenshots were captured in Chrome at 1366 × 768.

## Integrated graphics sample

With the production preview on port 3000, run `npm.cmd run benchmark --workspace apps/web` from a second terminal. The default ten-second workload covers the runner through the chair reveal after two seconds of warm-up. It includes loading the additional room geometry. The test machine had an Intel Core i7-12650H and 16 GiB RAM. Chrome reported Intel UHD and Firefox a generalized Intel HD renderer. Each headless browser used a 1280 × 720 viewport and transferred 1,901,083 bytes.

| Browser | First scene callback | Median interval | p95 | Intervals over 100 ms |
|---|---:|---:|---:|---:|
| Chrome 139.0.7258.155 | 839 ms | 6.90 ms | 7.10 ms | 1 |
| Playwright Firefox 162.0.1 | 973 ms | 6.94 ms | 13.90 ms | 2 |

The Firefox p95 increased from 6.96 ms in the Phase 3 sample. Repeated profiling is needed to isolate the cause. These single samples measure animation callback timing. They cannot establish sustained displayed frame rate across the whole chapter.

## What remains

- **First-time pacing.** No first-time players have been observed. The target is 10–15 minutes. The credits timer counts active simulation ticks. It excludes pause and inspection, and reloading loses unsaved time. For a playtest, record wall time independently from the first landing to the first credits. Log time at the chair, drawer and proof, hint use and where players hesitate. Ask who left the flat and which action taught the guest to move. Keep retake times separate.
- **Presentation.** The current build is silent. The earlier audio download failed. Light, symbols, text and movement carry the rhythm. Printed coats and narration stand in for a fully animated departing sleeve and stair descent. A dedicated contact book, final models, sound, quality tiers and the longer laptop performance test remain open.
- **Troubleshooting.** If a station is out of reach, use G. If the shutter is disabled, select a floor mark or move onto its centre. A replay must finish before another phrase starts. If a save warning appears, keep the current tab open until you finish. A confirmed restart replaces the local save.
