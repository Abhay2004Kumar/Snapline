# After You · Phase 1 report

**Build 0.1.0 · 24 December 2026** · [Project guide](../README.md) · [HLD](02-HLD.md) · [Game LLD](03-LLD-game.md)

## What to try

**Historical build.** Since Phase 2 the drop demonstration lives at [the probe route](http://127.0.0.1:3000/probe). The [current player report](06-phase-2.md) covers the main hallway.

Open [the local title screen](http://127.0.0.1:3000/) while the preview is running. Choose **Enter the hallway**. A brass-bound block drops onto the runner. Once it settles, **Drop again** releases it from its starting height. Try fullscreen, return to the title and re-enter. The camera remains fixed. Movement and object inspection are Phase 2. The first horror puzzle is Phase 3.

[![Title screen in Chrome](phase-1/title.png)](phase-1/title.png)

[![Rendered hallway after the block settles](phase-1/hall.png)](phase-1/hall.png)

These are Chrome captures from the production build. The title uses generated concept art. The hallway uses 3D geometry and a generated texture atlas. Decorative meshes, room dimensions and lighting are provisional. There is no audio, backend or analytics connection in this build.

## Setup and reproduction

Repository root on Windows, Node 22.18.0 and npm 11.6.4. Install Google Chrome locally for the Chrome channel. Playwright supplies its instrumented Firefox build.

```powershell
Set-Location -LiteralPath 'D:\coding\Game_trial'
npm.cmd ci
.\node_modules\.bin\playwright.cmd install firefox
npm.cmd run check
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run start --workspace apps/web -- --hostname 127.0.0.1 --port 3000
```

Use a second PowerShell terminal in the repository for the benchmark while the production preview is running.

```powershell
npm.cmd run benchmark --workspace apps/web
```

For development, stop the production preview and use `npm.cmd run dev`. The test suite starts its own server on loopback port 3188. To select another free port set `$env:E2E_PORT = '3190'` before running the suite.

## Implementation

| Source under apps/web | Purpose |
|---|---|
| `src/app/page.tsx`, `src/app/globals.css` | Title, local fonts, responsive layout, deliberately disabled game prefetch |
| `src/app/game/page.tsx`, `src/components/game/GameLoader.tsx` | DOM controls, WebGL capability probe, lazy import, timeout, retry and failure messages |
| `src/components/game/GameCanvas.tsx` | One React Three Fiber canvas, one Rapier world, a 60 Hz physics step, context-loss listener and first-frame mark |
| `src/game/environment/hallModel.ts` | Author geometry in metres, assign texture atlas coordinates and merge static meshes by material |
| `src/game/environment/Hall.tsx`, `src/game/physics/probe.ts` | Floor and wall colliders, light sources, rigid body and settling checks |
| `tests/unit/probe.test.ts`, `tests/e2e/foundation.spec.ts`, `tests/measure.mjs` | Numeric tolerances, browser interactions and performance sampling |

The frontend uses Next.js 16.5.3, React 19.3.1, Three.js 0.188.0, React Three Fiber 9.8.2, React Three Rapier 2.2.0, TypeScript 5.9.3 and Tailwind 4.3.5. The root lockfile records resolved versions. The button uses a local variant-based component. Drei helpers, Zustand and a full menu component setup can be introduced with actual consumers. The separate Node.js + Express service is scheduled for Phase 6.

The probe starts at 1.82 m. Its half-height is 0.135 m and the collider surface is 0.01 m above the origin. To allow another drop, 12 consecutive physics steps must place its center within 8 mm of 0.145 m at less than 0.025 m/s vertical speed. The block's rotation is locked for this measurement. Only the probe remounts on replay.

## Verification

| Check | Observed result |
|---|---|
| Clean dependency installation | Passed with npm ci. npm flagged ESLint 9 as deprecated. Check plugin compatibility before upgrading the lint toolchain. |
| TypeScript, ESLint and production compilation | Passed. Next.js generated the landing and game shells. |
| Vitest | 2 passed. Accept slight contact tolerance and reject falling, suspended and buried states. |
| Chrome | 3 passed. Title, drop, replay, reload, route re-entry, simulated unavailable WebGL with successful retry and synthetic context loss. |
| Firefox | Same 3 passed. |
| Visual review | Examined the Chrome title and settled hallway screenshots at 1366 × 768. |

The first browser run exposed a test error. The browser retains resource timings across Next.js transitions. Clearing the timing log before navigating back isolates fresh downloads. The test checks for no canvas or new game texture/WASM resource on the title and exactly one canvas after each entry. It does not count internal physics allocations. The graphics failure tests simulate API behavior rather than physically disconnecting a GPU.

## Local baseline

One cold browser context per engine against a running local production server, direct visit to `/game`, 1280 × 720, 2 s warm-up then 10 s of animation frame sampling. Laptop CPU Intel Core i7-12650H, 16 GiB memory. Chrome reported Intel UHD via ANGLE Direct3D 11. Firefox returned a generalized Intel HD renderer string.

| Headless browser | First scene frame | Reported transfer | Median frame interval | p95 | Intervals over 100 ms |
|---|---:|---:|---:|---:|---:|
| Chrome 139.0.7258.155 | 1,055 ms | 1,848,403 B | 6.90 ms | 7.10 ms | 0 |
| Playwright Firefox 162.0.1 | 993 ms | 1,848,403 B | 6.94 ms | 6.96 ms | 0 |

The app marks the first frame callback after the scene and physics boundary resolve. Transfer is the sum of navigation and resource timing transferSize values. Intervals measure browser animation callbacks, not independently verified GPU presentation. The static view stayed within the initial transfer and interval budgets. A remote cold load on a throttled connection, sustained movement, memory profiling and three 60-second full-level runs remain unmeasured.

## Troubleshooting and next step

- If browser checks time out before the first test, confirm the production build exists, the test port is free and local loopback connections are available.
- If the WebGL fallback appears, use an accelerated desktop browser. If the scene fails to load, inspect the material atlas request and browser console before retrying.
- If the block does not settle, inspect the body height, floor top and vertical speed. Check for a second collider before changing tolerances.

Phase 2 starts with grounded first-person movement and furniture collision. Preserve the drop probe in a dedicated test scene when the playable hallway takes over.
