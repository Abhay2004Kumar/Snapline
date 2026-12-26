# After You · Phase 5

**Chapter I · 0.5.0 · 25 December 2026** · [Play locally](http://127.0.0.1:3000/) · [Controls](../README.md) · [HLD](02-HLD.md) · [Game LLD](03-LLD-game.md)

## Things to try

1. Invent a knock. Listen for a second presence when you step on the runner. Use **V** to look down and compare the direction of the sound with the dry print.
2. Press **P** and open **Contact book**. The book fills in as you learn the knock, the guest’s side, the duet and the connection to the family photograph.
3. In **Settings**, change the volume of the guest independently of the interaction cues. Try playing muted. The rings, prints, captions and pulse indicators carry every clue.
4. Finish the chapter and choose **Review my play time** on the first credits. **Retake the last photograph** lets you try another ending while keeping your original checkpoint.

[![The restored dining room checkpoint](phase-5/dining.png)](phase-5/dining.png)

[Hallway](phase-5/hall.png) · [Pause controls](phase-5/paused.png) · [Low quality with accessibility settings enabled](phase-5/settings.png)

<details>
<summary>Ending spoilers and both 3D scenes</summary>

The red repair in the prints belongs to the empty Sunday coat. On Street, it waits at the top of the stairwell and lifts one sleeve. On Home, it leaves in your place. The original knock comes back altered. The stairwell sequence runs for at least six simulation seconds unless skipped. You can pause and resume it. Reduced motion holds a pose while the reply plays.

[Street · The wave](phase-5/wave.png) · [Home · The descent](phase-5/stairs.png) · [Step-by-step solutions](08-phase-4.md)

</details>

## What changed

All code paths below are relative to `apps/web`. This remains a client-side Next.js chapter. The planned [Express service](04-LLD-services.md) is a separate milestone.

| Area | Implementation and trade-off |
|---|---|
| Rendering | `src/game/environment/LightRig.tsx` reuses five point lights and fades sources as the player moves. The hallway, gallery and final set are staged during loading. Preparing material programs before play adds startup work and avoids changing the light count when the door opens. |
| Laptop controls | `src/game/settings.ts` caps the 3D canvas at 960 × 540, 1280 × 720 or 1920 × 1080 equivalent pixels. Balanced is the default. Low disables rain. DOM text remains sharp at native resolution. Motion, contrast, type size and audio choices live in `tim.after-you.options`, independently of progress. |
| Story and art | `scripts/tailor.mjs` generates the original `public/models/sunday-coat.glb` with jointed sleeves, buttons and red mending. `src/game/environment/Stairs.tsx` builds the landing, rails, windows and rain. The story clock drives the animation and reply. |
| Audio | `src/game/audio/presence.ts` uses a gesture-activated Web Audio graph. The guest moves in stereo according to the dry path, chair and exposure. Its breathing changes during a fault. The master gain fades out on pause, when hidden and at credits. No microphone is involved. |
| Timing | `src/game/progression/story.ts` records six cumulative tick counts. `checkpoints.ts` checks their order, range and stage. Old saves can omit the timings. A retake leaves the original timing and ending untouched. |

## Performance on integrated graphics

The short production test repeats the same right, right, left, left sequence, walks toward the table and observes the chair. Each sample follows two seconds of warm-up and measures ten seconds of animation callbacks. The original phase was measured again before changing the renderer.

| Browser and game version | Ready | Transfer in bytes | Median | p95 | Gaps over 100 ms |
|---|---:|---:|---:|---:|---|
| Chrome 0.4.0 | 827 ms | 1,901,083 | 6.90 ms | 7.10 ms | 826 ms |
| Chrome 0.5.0 | 997 ms | 1,995,168 | 6.90 ms | 7.20 ms | None |
| Firefox 0.4.0 | 969 ms | 1,901,083 | 6.94 ms | 13.90 ms | 111 ms and 611 ms |
| Firefox 0.5.0 | 1,355 ms | 1,994,667 | 6.94 ms | 13.88 ms | None |

The large delays coincided with revealing the dining room. The newer ready mark includes shader preparation. In these samples, reaching that mark took an extra 170 ms in Chrome and 386 ms in Firefox. The short run had no gap over 100 ms after the change.

### Repeated chapter route

The extended test uses a fresh browser context each run, warms up for ten seconds, then measures 60 seconds. It crosses the runner, turns to survey the dining room, plays the duet, opens the archive, looks around the portrait alcove, completes Street and retakes Home. It uses guided travel and known answers. The benchmark verifies the route through the second credits, then looks around again. The sampling window stays fixed even if the script takes longer.

The Windows laptop was plugged in with the Turbo power plan active. It had a Core i7-12650H and 16 GiB of RAM. Chrome 139.0.7258.155 reported Intel UHD through ANGLE. Playwright Firefox 162.0.1 reported a generic Intel HD renderer. Both ran headless at 1280 × 720 on Balanced against the local production server.

| Browser and run | Ready | Intervals | Median | p95 | Gaps over 100 ms |
|---|---:|---:|---:|---:|---|
| Chrome 1 | 3,142 ms | 8,598 | 6.90 ms | 7.10 ms | 111 ms and 160 ms during dialogs |
| Chrome 2 | 880 ms | 8,634 | 6.90 ms | 7.10 ms | None |
| Chrome 3 | 879 ms | 8,635 | 6.90 ms | 7.10 ms | None |
| Firefox 1 | 1,489 ms | 7,224 | 6.94 ms | 13.90 ms | None |
| Firefox 2 | 1,204 ms | 6,662 | 6.94 ms | 16.60 ms | 1,294 ms after step four, 766 ms at the table, 457 ms in a dialog |
| Firefox 3 | 1,242 ms | 5,916 | 6.94 ms | 16.10 ms | 1,500 ms in a dialog and 873 ms at the camera |

**Verdict.** All six Balanced runs kept the 95th percentile within the 16.7 ms budget. Three runs still had at least one hitch over 100 ms, with the worst interval lasting 1.5 seconds. Preloading and keeping the light count stable helped on the short route, but the longer route shows that hitching can recur. A repeat of the fourth-step delay in Firefox means the earlier result cannot establish that shader preparation solved it. For the next profiling pass, capture main-thread and GPU traces across that step and the portrait panel, then compare with dialog backdrop blur disabled.

### Low quality comparison

The same chapter route ran once per browser with a verified 960 × 540 canvas in the 1280 × 720 viewport. That reduces 3D pixels by about 44% and disables rain. Both runs met the Low median and p95 budgets. Firefox finished this sample without a long gap. Chrome still paused at two dialogs. One sample per browser cannot establish a consistent improvement.

| Browser | Ready | Intervals | Median | p95 | Gaps over 100 ms |
|---|---:|---:|---:|---:|---|
| Chrome | 1,066 ms | 8,602 | 6.90 ms | 7.10 ms | 111 ms at the table and 146 ms at the print drawer |
| Firefox | 1,392 ms | 7,787 | 6.94 ms | 13.88 ms | None |

These are intervals between browser animation callbacks. They include time spent in the interface and cannot establish the number of frames displayed on the laptop panel. The dialog labels describe which view was present when a long interval ended. They do not identify its cause. The tests also leave throttled network loading, sustained battery use, peak memory and GPU draw counts unmeasured.

## Verification

| Check | Result |
|---|---|
| Production build | After You 0.5.0 built successfully with Next.js 16.5.3. The local `/game` route returned HTTP 200. |
| Static checks and unit tests | TypeScript and ESLint passed with zero warnings. All 30 tests in eight files passed, including old saves, invalid timestamps, double skip, audio direction, resolution and checkpoint recovery. |
| Browser suite | All 28 original browser cases passed across Chrome and Firefox. The run included both chairs, both endings, pause and resume on the stairs, retaking without overwriting progress, settings after reload and graphics recovery. |
| Focused follow-up | Four of four checks passed in `polish.spec.ts`. This reran the two audio and preference checks and added one keyboard-only run per browser. Both reached Home credits using Tab and Enter, with Low quality, mute, reduced motion, larger text and high contrast enabled. That makes 30 distinct browser cases across the two runs. |
| Audio output | An analyser at the master output detected a signal after user interaction, silence during mute and pause, and a signal again after unmuting. The low-resolution test checks the actual canvas dimensions. |

## Reproduction

Use Node 22.18, npm 11 and Chrome on Windows. From the repository root, stop an older preview before a rebuild. The model is included. Run `npm.cmd run model --workspace apps/web` only to regenerate it from source.

```powershell
npm.cmd ci
.\node_modules\.bin\playwright.cmd install firefox
npm.cmd run check
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run start --workspace apps/web -- --hostname 127.0.0.1 --port 3000
```

Playwright starts its own production instance on port 3188. With the separate port 3000 preview running, use a second terminal for the performance checks. Run them independently of other tests.

```powershell
npm.cmd run benchmark --workspace apps/web
npm.cmd run benchmark --workspace apps/web -- --chapter --repeat
npm.cmd run benchmark --workspace apps/web -- --chapter --low
```

## What still needs people or assets

- **Pacing** remains unverified with zero first-time players observed. The target is 10–15 minutes. On fresh saves the credits show active time by stage, hint use and unsuccessful attempts. Pauses, inspection, hidden time and retakes are excluded. Reloading loses uncheckpointed time. For each new player, also measure wall time from landing to first credits, record where they hesitate and ask who left the apartment. Check whether at least two of the first three can predict the next dry print without coaching.
- **Audio** works through live browser cues. The Sound download failed for the separate wood, brass, chair and rain clips, so those files are absent from this build. Browser tests measure output signal levels. A listening session on speakers and headphones is still needed to judge balance, direction and comfort.
