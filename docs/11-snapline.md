# SNAPLINE · Drone combat

[Play locally](http://127.0.0.1:3000/) · [After You archive](http://127.0.0.1:3000/after-you)

| Arena | Setting | Desktop | Phone |
|---|---|---|---|
| Skybreak | Sunset rooftop with rail traffic and a wet runway | [View](snapline/arena-1.png) | [View](snapline/phone-1.png) |
| Ultraviolet | Mountain sanctuary with hanging lanterns, tiered temples and a violet flower in the deck | [View](snapline/arena-2.png) | [View](snapline/phone-2.png) |
| Flashpoint | Volcanic foundry with glowing vents, rising embers and hexagonal cooling plates | [View](snapline/arena-3.png) | [View](snapline/phone-3.png) |
| Zero Hour | Orbital station with a ringed planet, rotating machinery and solar panels | [View](snapline/arena-4.png) | [View](snapline/phone-4.png) |

## First run

Pick any level or play them in sequence with **Next level**. Hold **W** and **Space** and steer alongside a drone. The cyan line follows your path. The orange line shows where it will snap. Release **Space** when a drone turns cyan. Sweep a wide curve around a group to cut several at once. The radar points in the direction of travel when skating forward.

Direct drone contact costs one shield and breaks your chain, even while drawing a cable. A cyan lock alone offers no protection. Release to cut before impact, jump high enough to clear the drone, or dash through it for a safe kill.

| Level | Cut goal | Time | Shields | Warning | Attack pattern |
|---|---:|---:|---:|---:|---|
| 01 Skybreak | 12 | 75 s | 4 | 1.35 s | Single shots |
| 02 Ultraviolet | 15 | 70 s | 4 | 1.15 s | Three-shot spread, single shot |
| 03 Flashpoint | 18 | 65 s | 3 | 1 s | Shock ring, spread |
| 04 Zero Hour | 22 | 60 s | 3 | 0.85 s | Spread, ring, spread |

Watch the highlighted radar contact and the red lines. Cut the attacker before the countdown ends to cancel its volley. Steer off the lines, jump when the expanding ring approaches, or dash through the attack. Each hit breaks the chain and costs one shield. You have 1.45 seconds of protection after a hit. Losing the last shield ends the run.

| Input | Action |
|---|---|
| W / S or up / down | Accelerate, brake and reverse |
| A / D or left / right | Steer |
| Drag the mouse | Adjust heading |
| Space | Hold to draw the cable, release to cut |
| Shift | Dash through drones, then recharge for 2.4 seconds |
| E or right click | Jump |
| Esc or P | Pause and resume |

### On a phone or tablet

[Portrait controls](snapline/mobile-portrait.png) · [Landscape controls](snapline/mobile-landscape.png)

Push the left stick up to accelerate. Drag diagonally to steer while moving, pull down to brake and reverse, or let go to coast. Hold **Cable** with your right thumb as you pass a drone. Lift that thumb when the button turns cyan and reads **Cut**. You can keep steering throughout. Tap **Jump** to clear a shock ring or **Dash** to burst through danger. The dash button displays the remaining cooldown.

The game pauses when you rotate between portrait and landscape. Tap **Resume** and place your thumbs back on the controls. The volume slider is available on the main menu even on narrow screens.

The game starts at 55% volume on first interaction. The speaker toggles mute. Move the slider to adjust the mix. Output fades down on pause and tab hiding. Local storage holds the selected zero-based level in `snapline.level`, volume in `snapline.volume` and per-level high scores in `snapline.best` or `snapline.best.1` through `snapline.best.3`.

## High-level design

The root Next.js page loads the game engine on the client. The engine owns the input handlers, rendering and audio. The React overlay receives snapshots for score, countdown, targets, dash cooldown and radar. Solo runs its simulation locally without a backend. In a room, Express runs the simulation and sends snapshots to all players over WebSockets. Both modes share the same movement and hit detection code. The [multiplayer design](12-rooms.md) covers controls, message flow, deployment and tests.

Each level has a distinct 3D environment around the same circular play area. A fixed-step simulation handles planar movement and airborne poses. Three.js renders the rider and active environment with a lower-resolution reflected view for the deck. Sound comes from the simulation. The audio graph has no microphone input.

### Combat and progression

Each stage has its own starting formation, lateral movement, pursuit speed, goals and attack timing. The fixed-step simulation owns warnings, damage and victory. The renderer consumes that state to draw warnings and projectiles. The HUD receives a shield count, attack countdown and ring proximity prompt. A clear advances on confirmation, while a timeout or shield loss offers a same-level retry.

### Visual design

Selecting a level previews its arena behind the skater. The renderer builds each environment on first use and keeps it for retries. Only the selected environment is drawn in the main and reflection passes. The deck shader switches its inlay pattern with the level. Static landmarks share a geometry batch, and particle motion uses the scene clock. The renderer releases every cached environment when the game closes.

The white shoulder plates, orange scarf and cyan flywheel keep the skater visible against the city at chase-camera distance. The three stripes on the shoulder and flywheel echo the title mark. Each drone has a swept silhouette, a central eye and a projection on the deck. The moving orange brackets widen and align when the drone locks. The lens and floor marker turn cyan. The HUD also reports the lock.

The client builds the models locally from cross sections and beveled parts. It batches rigid details together at each joint and shares one drone hull across six targets. A reflection pass supplies the wet deck. The main view draws the skyline, rail traffic, characters, deck and effects. On desktop, reflections use 48% of each drawing-buffer dimension and the main buffer uses at most 1.6 million pixels.

On devices with a coarse primary pointer, the game shows touch controls and caps the main buffer at 820,000 pixels. Reflections use 36% of each dimension at full detail and 28% at reduced detail. A two-second sample below 37 frames per second lowers resolution by one step, down to 70% per dimension. Four consecutive samples at 54 frames per second or higher restore one step. The simulation stays at 60 fixed steps per game second. The portrait camera pulls back and widens its field of view to show more of the attack area.

## Low-level design

Paths are under `apps/web/src`.

| Module | Responsibilities |
|---|---|
| `app/page.tsx`, `app/Snapline.tsx`, `app/snapline.css` | Route viewport, start screen, controls, HUD, pause and results |
| `app/TouchRide.tsx`, `snapline/mobile.ts` | Per-finger pointer capture, stick dead zones, adaptive render resolution and reflection sizing |
| `snapline/engine.ts` | Input capture, 60 Hz accumulator, pause on blur, best score and cleanup |
| `packages/contracts/src/run.ts` | Shared steering, momentum, jump, boundary reflection, drone motion, cable and scoring. The web module re-exports it. |
| `snapline/scene.ts` | Chase camera, mirrored pass, moving drones, trail ribbons and impact particles |
| `snapline/city.ts` | Seeded towers, illuminated signs, animated overhead transit, sky and reflective runway shaders |
| `snapline/arenas.ts` | Level selection, batched scenery, drifting particles, foundry exhaust and rotating station rings |
| `snapline/horizons.ts` | Moon and aurora, volcanic ridges, or a ringed planet and star field |
| `snapline/armor.ts` | Indexed shells with per-vertex tint and finish, plus view-dependent reflections for glass and painted armor |
| `snapline/rider.ts` | Equal-length leg solver, counter-swinging arms, active jump pose and wind-driven scarf with updated surface normals |
| `snapline/wake.ts` | Each blade provides a world-space heel position. A 44-point ribbon follows its vertical and lateral movement and resets on restart |
| `snapline/drone.ts` | Shared drone hull, lens, rear grille and four targeting brackets. The scene animates the bank, hover and lock indicator for each target |
| `snapline/weapons.ts` | Three projected aiming lines, a charging circle and a reusable pool for bolts and shock rings |
| `snapline/audio.ts` | Quiet drive harmonics, cable resonance and short directional sounds for warnings, weapons, hits and movement |

The first warning starts at 3.2 seconds on Skybreak and 2.5 seconds elsewhere. Subsequent charge intervals are 3.9, 3.5, 2.8 and 2 seconds. A drone near ten units from the player freezes its aim when charging. A distant ring attack becomes a spread beyond 18 units. Normal shots use swept relative motion so a fast player cannot cross a bolt between simulation ticks. Rings expand to 25 units. The simulation checks rider height against each attack and ignores damage during a dash. Destroying the last drone wins before new damage is resolved.

The wire retains the most recent 120 sampled positions. The current rider position closes the shape. A drone counts if its centre falls inside the polygon using an even-odd test or within 2.25 world units of an edge. Dash collisions use the swept segment between two fixed steps. Hits are evaluated in the horizontal plane even during a jump. Up to six drones are present. Each cut earns 100 points, plus 25 for each preceding cut in the four-second chain, capped at a 200-point bonus per drone.

When a drone passes close to the camera, its model shrinks smoothly to keep the skater visible. Its floor marker retains its full size and its rear grille shows the same lock state as the lens. The camera hides the model once it passes 2.6 units behind the skater. This visual adjustment has no effect on scoring.

Drone contact uses the closest distance between the rider and drone over one simulation step. A surviving drone within 0.95 units hits a rider below 1.4 units of jump height. A successful cut or dash on that step removes the target first. Contact, bolts and shock rings share the same 1.45-second protection window.

## Run and verify

Use Node 22.18 and npm 11 from the repository root. Install dependencies once with `npm.cmd ci`.

```powershell
npm.cmd run dev --workspace apps/web -- --hostname 127.0.0.1 --port 3000
```

For the production checks, use installed Chrome and the Playwright Firefox binary. The tests start their own preview on port 3188.

```powershell
npm.cmd run check:web
npm.cmd run build
npm.cmd run test:e2e --workspace apps/web -- snapline.spec.ts mobile.spec.ts arenas.spec.ts foundation.spec.ts
```

The simulation tests cover loop geometry, straight cuts, cable limits, dash cooldown, jump landing, timeout and a complete win. The art tests check blade contact during turns, moving trail anchors during jumps, clearing trails on restart and mesh batching. Browser tests exercise a real cable release, combo scoring, the sound output, mute, pause, restart and saved volume. The foundation suite also checks access to the earlier game.

The production build, TypeScript, lint and 55 frontend unit tests passed. The combat tests cover all four clears, direct contact, near misses, cancellation, simultaneous hits, jump and dash timing, shield loss, replay and saved level selection. In a deterministic targeting simulation, steering and cutting alone cleared the first two stages. Adding timed jumps let that same strategy finish Flashpoint and Zero Hour.

Touch layout checks cover 320 × 568, 568 × 320 and 768 × 1024 in Chrome and Firefox. The Chrome two-contact test uses the browser input protocol to accelerate while holding the cable, release it for a scored cut, rotate from 390 × 844 to 844 × 390, resume, jump and dash. Firefox skips the Chromium-specific input protocol. These tests use browser emulation.

The mix uses synthesized tones with no looped wind, city hiss or proximity buzz. A double beep precedes attacks. Samples below measure the master output after the first gesture at 55% volume. RMS and peak use a full-scale amplitude of 1. The moving sample includes cable tension.

| Browser | Idle RMS | Skating RMS | Skating peak |
|---|---:|---:|---:|
| Chrome | 0.016 | 0.025 | 0.057 |
| Firefox | 0.016 | 0.025 | 0.057 |

### Phase 1 rendering checks

Each sample ran for six seconds at 1366 × 768 in a headless desktop browser on Intel integrated graphics against the local development server. The skater accelerated with the cable active, then turned right throughout the sample. Measurements are intervals between browser animation callbacks. Lower values indicate more frequent updates.

| Browser | Original median | Refined median | Original 95th percentile | Refined 95th percentile |
|---|---:|---:|---:|---:|
| Chrome | 6.9 ms | 6.9 ms | 7.2 ms | 7.1 ms |
| Firefox | 13.9 ms | 13.9 ms | 20.8 ms | 13.9 ms |

No interval exceeded 100 ms. These short runs capture browser scheduling on one laptop and cannot establish sustained GPU performance. The 390 × 844 portrait check used desktop browser emulation. Physical phones remain untested.

## Limits

The four arenas share the same collision boundary. Scenic structures and volcanic effects cannot damage or block the player. Pausing stops solo play. In a room, it releases local controls and the server keeps playing. The audio is synthesized live. Browser signal levels cannot predict perceived loudness on a particular headset.
