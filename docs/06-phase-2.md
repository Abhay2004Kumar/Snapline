# After You · First-person exploration

**Build 0.2.0 · 24 December 2026** · [Controls and roadmap](../README.md) · [HLD](02-HLD.md) · [Game LLD](03-LLD-game.md)

## Play the scene

Start at [the title](http://127.0.0.1:3000/) or [the hallway](http://127.0.0.1:3000/game). Walk forward with W. When the focus hint appears use F, then E to open Mum’s letter. Turn it over. Use Esc to return and I to reread it. Move farther down the hallway until the cycle hint appears and use F to switch between the table and the wall picture. Try the door at the far end.

[![Hallway view](phase-2/hall.png)](phase-2/hall.png)

[![Letter in focus](phase-2/focus.png)](phase-2/focus.png)

[Read the letter](phase-2/letter.png) · [View pause controls](phase-2/paused.png)

These are production screenshots captured by Playwright in Chrome. This version tests exploration and reading. The door remains closed. There is no quest ending, guest, audio, checkpoint or backend yet.

## Implementation decisions

- Rapier sweeps a 0.32 m radius capsule at 60 Hz, with a 0.55 m cylindrical half-height, 1 cm skin and a 1.60 m eye height. WASD input is normalized to 3.2 m/s regardless of diagonal input. Ground snapping and a 20 cm step limit are enabled. The camera reads the interpolated head position after physics.
- The floor, walls, table and projecting lamp use simple solid colliders shared with the unit tests. The rendered meshes provide finer line-of-sight checks. Selection starts from the center of the view, intersects labeled boxes within 2.2 m, then rejects targets hidden by nearer geometry. Keyboard focus uses the same visibility rule. Interaction checks the current ray again when consuming input.
- Each mounted session owns its Zustand store. The HUD observes changes in mode, focus, capture and settings. Mouse deltas, held keys and camera transforms remain outside React rendering.
- Inspecting an object suspends movement, opens a native dialog and releases capture intentionally. Closing it attempts to restore prior capture. Unexpected loss, hidden tabs and window blur pause play. Pending keys and actions are cleared. When capture is unavailable, drag and arrow controls remain available.
- The original drop test is isolated at [the probe route](http://127.0.0.1:3000/probe). The normal game route renders the player instead. The new player modules and paths are listed in the [game LLD](03-LLD-game.md).
- The npm workspace now explicitly depends on Zustand 5.1.1 and Rapier compatibility package 0.19.2, matching the installed renderer bindings. The lockfile was updated offline. Next.js uses the experimental Turbopack worker-thread setting because its PostCSS child process could not connect to a loopback port in this workspace. The production build passed with this setting.

## Reproduce the checks

Run in PowerShell at the repository root with Node 22.18 and npm 11. The browser suite uses an installed Google Chrome and Playwright Firefox. Stop any existing preview before rebuilding.

```powershell
npm.cmd ci
.\node_modules\.bin\playwright.cmd install firefox
npm.cmd run check
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run start --workspace apps/web -- --hostname 127.0.0.1 --port 3000
```

The tests use port 3188. Set `$env:E2E_PORT` to a free port if needed. With the production preview running, use a second terminal for `npm.cmd run benchmark --workspace apps/web`.

| Check | Result |
|---|---|
| Strict TypeScript, lint and production build | Passed |
| Vitest | 10 passed, including real Rapier movement, diagonal speed, four walls, furniture, sliding, selection, sight obstruction, session isolation and the drop probe |
| Chrome | 8 of 8 passed |
| Playwright Firefox | 8 of 8 passed |

Each browser exercised navigation, scene re-entry, probe replay, simulated WebGL failure and context loss, letter inspection and recall, walking to the door, keyboard look, simulated blur during movement, sensitivity, pause and resume, drag fallback, cycling to the photograph, real pointer capture, deliberate release for reading, recapture and unexpected loss. The first version of the cycling test assumed which item was nearest after a timed walk. The revised test waits for the visible cycle hint and verifies the two actual targets.

## Movement baseline

A fresh headless browser loaded the production game locally at 1280 × 720 on a Core i7-12650H laptop with 16 GiB RAM. Chrome reported Intel UHD through ANGLE. Firefox returned a generalized Intel HD renderer label. After two seconds of warm-up, the ten-second sample covered walking forward and backward and turning left and right.

| Browser | First scene callback | Transfer | Median interval | p95 | Above 100 ms |
|---|---:|---:|---:|---:|---:|
| Chrome 139.0.7258.155 | 853 ms | 1,882,799 bytes | 6.90 ms | 7.10 ms | 0 |
| Playwright Firefox 162.0.1 | 940 ms | 1,882,799 bytes | 6.94 ms | 6.96 ms | 0 |

These are single-run animation callback intervals. Actual display presentation, network loading over the internet and full-level sustained performance still require testing.

## Troubleshooting

If no prompt appears, move within reach and press F. A lamp or table edge may block a sight line. If the browser releases capture, Resume restores controls. Click an empty area again or drag if the browser declines recapture. Refreshing the page resets the session, including sensitivity and letter recall.
