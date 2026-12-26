# Low-level design · After You

**Gameplay contracts** · [Project status](../README.md) · [HLD](02-HLD.md) · [Express API](04-LLD-services.md)

## 1. Ownership and module layout

Paths are relative to `apps/web/`. See the [Phase 5 performance report](09-phase-5.md) and [Phase 6 integration report](10-phase-6.md). The Express backend has no role in resolving a move.

### Optional reporting in 0.6.0

`src/lib/api.ts` subscribes to committed transitions after hydration. `clock()` exposes the run UUID and active milliseconds. A fresh run checks the landing choice on entry. A resumed run requires a matching local consent marker. The separate `tim.after-you.reporting` key holds the consented run UUID or a pending revocation marker. Retakes, the probe and a missing consent marker produce no new gameplay events. Browser settings, knock contents, wet steps, photograph choices and ending stay local.

On the runner a blocked prefix or legal fourth impression ends an attempt. At the table a failed phrase increments the attempt count. A correct phrase keeps its attempt ID through the echo. An exposure makes a new attempt and insertion credits its ID. A single active clock sets heartbeat and assistance thresholds. `Pilot.tsx` renders the landing and pause choices, explicit session link, receipt state and draft. Progress never waits on an acknowledgement.

| Phase | File | Responsibility |
|---|---|---|
| 1 | `src/app/game/page.tsx`, `src/components/game/GameLoader.tsx` | DOM shell, capability checks, browser-only import, loading and retry |
| 1 | `src/components/game/GameCanvas.tsx`, `src/game/environment/Hall.tsx` | Single R3F canvas, corridor, floor, light, Rapier world and a temporary falling test object |
| 1 | `src/game/environment/hallModel.ts`, `src/game/physics/probe.ts` | Group stationary geometry by surface and define floor contact tolerances |
| 2 | `src/game/player/Player.tsx`, `src/game/player/input.ts` | Fixed-step player binding, camera, key and pointer events, blur and capture loss |
| 2 | `src/game/player/controller.ts`, `src/game/physics/hallBounds.ts` | Capsule motion and shared collision proxies |
| 2 | `src/game/interactions/resolve.ts` | Letter, photograph and door anchors, visibility, reach and keyboard focus |
| 2 | `src/store/gameView.ts`, `src/components/interface/GameOverlay.tsx` | Per-session inputs, overlay, pause, sensitivity and letter recall |
| 3 | `src/components/interface/Chapter.tsx`, `src/app/chapter.css` | Knock controls, replay, guided steps, hints, readable feedback and storage warnings |
| 3 | `src/game/guest/signature.ts`, `src/game/puzzles/runner.ts` | Four knocks, normalized intervals, dry route and seat selection |
| 3 | `src/game/progression/story.ts`, `src/game/progression/checkpoints.ts` | Session state, replay queue, milestones, local persistence and event recorder |
| 3 | `src/game/environment/Guest.tsx`, `src/game/environment/Hall.tsx` | Wet treads, dry footprints, paper boat, door light, animated chair and fabric |
| 4 | `src/game/puzzles/duet.ts`, `src/game/puzzles/portrait.ts` | Shared turns, guest positions, proof validation and outcomes |
| 4 | `src/game/progression/stations.ts`, `src/game/environment/Gallery.tsx` | Guided anchors, interaction ranges, locked passages, marks and exit |
| 4 | `src/components/interface/Stations.tsx`, `src/components/interface/Print.tsx`, `src/app/stations.css` | Table, print drawer, viewfinder, proof, ending controls and credits |
| 5 | `src/game/environment/LightRig.tsx`, `src/components/game/GameCanvas.tsx` | Five active lights, shader warm-up and resolution budget |
| 5 | `src/game/environment/Stairs.tsx`, `scripts/tailor.mjs`, `public/models/sunday-coat.glb` | Stair geometry, animated sleeve joints, fabric silhouette, brass buttons, stitched cuffs and window rain |
| 5 | `src/game/audio/presence.ts`, `src/game/settings.ts` | Audio graph, stereo direction, preferences, input validation and cleanup |
| 5 | `src/components/interface/Preferences.tsx`, `src/app/polish.css` | Settings, contact book, loading states, ending controls and accessibility styles |

## 2. Domain model

### Implemented state and timing in 0.5.0

The story store is session-local. Door inputs and guided moves call guarded methods synchronously. A guided move schedules the next physical translation once. Real walking supplies the capsule centre after each physics step. Both paths call `stamp` and share one commit function. The movement controller ignores another stamp while a translation is pending. Holding a key never repeats a guided move.

| State | Accepted input | Effect |
|---|---|---|
| `door` | Wood or brass up to four times, clear, replay, even spacing | Explicit entry with four taps outside playback seals the pattern and saves the run |
| `runner` | Walk across the next row or choose a side, undo, reset, hint | First invalid prefix blocks forward stamps. A legal fourth stamp opens the doorway and commits the route. |
| `seated`, waiting | Walk past Z = −4.56 m | Start the chair clock once, cancel any manual replay and record arrival |
| `seated`, moving | Pause or watch | Move 0.58 m and turn 0.24 rad over 90 ticks, then compress the cushion and raise two folds over 90 ticks |
| `seated`, settled | Replay, explore, restart | Name the side and play the knock once. Restore directly at tick 180 without another announcement event or automatic replay. |

Scheduled beats use cumulative intervals and an ordinal. A visible pulse lasts 12 active ticks. A silent gap keeps the replay lock until the last pulse ends. Pausing stops the physics clock. The recorder holds the latest 100 event names in memory. Hints alternate between an observation, a direct clue and hidden. Only the first two increment the hint count.

### Beyond the runner

The `seated` state keeps the dining room and corridor loaded. A second field, `part`, controls which station can respond. The player must have arrived, finished the chair motion, reached the active station and cleared any pending guided move or playback before changing a puzzle. G queues one safe translation. Each fixed step consumes at most one translation, then Rapier reports the new contact. E opens a native dialog with keyboard focus. In `operate` mode the chapter clock continues while player walking stops. Esc returns to exploration. P pauses and closes the station. Drafts remain in memory.

| Part | Guided X, Z in metres | Contact and completion |
|---|---|---|
| `table` | 0, −5.30 | Z < −4.56 and absolute X < 1.8. All four slots must be filled. After a valid duet and guest echo, open the side passage. |
| `archive` | 4.4, −5.22 | X > 3.25 and Z < −4. Take the release to remove the slats across the gallery. |
| `camera` | 4.4, 0.68 | X > 2.8 and Z > 0.42. Only a recomputed valid proof may advance. |
| `farewell` | 4.4, 3.46 | 3.37 < X < 5.43 and Z > 2.3. Stay takes one tap. Leave requires opening and crossing the threshold at Z > 5.08. |
| `complete` | Credits | Restore the first proof. Retake returns to the camera and suppresses saves and event recording until restart. |

The simulated camera faces positive Z. World X of mark m is 4.4 + (1.5 − m) × 0.82. A valid pose needs absolute X error under 0.31 m at an inner mark and absolute Z error at most 0.42 m from 2.86. A guided pose uses these same contacts. An exposure freezes pose, guest mark, beat and result. Moving away after taking it cannot change the proof. Discard makes the shutter editable again.

Only the story can schedule the duet, echo and two closing replies. All use the same pulse queue. Each successful duet emits four shared beats followed by four guest beats. Stay substitutes one player tap for the first beat and plays the remaining three. Leave appends a brass pulse 40 ticks after the fourth. Closing the station leaves the queue intact. A restart clears it.

### Presentation and ending clock

The WebGL device pixel ratio equals the lesser of 1 and the square root of the tier’s pixel budget divided by viewport area. Low uses 518,400 pixels, Balanced 921,600 and High 2,073,600. The viewport resize subscription updates the Canvas prop. A resize or re-render keeps the selected ratio. The three tiers affect presentation only.

The first key or pointer gesture unlocks the audio graph when unmuted. One loop of noise feeds independent band-pass branches. A low frequency modulator controls breathing strength. The feedback envelope responds to changes in pulse, footprint, pose, guest beat and proof. A stereo panner follows the dry side at ±0.62, then the portrait mark at (mark − 1.5) × 0.52. The master gain ramps to zero on mute, pause, tab hiding or credits. Unmount aborts gesture listeners, unsubscribes all stores and closes the context.

A valid final action starts the epilogue. The active clock holds the player still in operate mode. The stairwell camera observes one of two poses. The Street sleeve rotates around shoulder and elbow. The Home coat moves 0.37 m horizontally and drops 0.145 m per step. A smooth interpolation follows each tread. Reduced motion samples a static pose at 3.2 seconds. The first response is delayed by 78 ticks. At 360 ticks the story finishes once the pulse queue is empty. Skip clears pending beats and uses the same completion function. Both branches save only on first completion.

### Design model for the chapter

Use a small deterministic state machine. The guest has no chase AI. Its apparent intelligence comes from answering specific choices the player remembers making.

```ts
type Side = "L" | "R"
type Surface = "wood" | "brass"
type Turn = Surface | "gap"
type Four<T> = readonly [T, T, T, T]
type Beat = 1 | 2 | 3 | 4
type Mark = 0 | 1 | 2 | 3
type Pose = 1 | 2
type Signature = {
  taps: Four<Surface>
  spacingTicks: readonly [number, number, number]
}
type Proof = {
  exposure: Beat
  player: Pose
  guest: Mark
  result: "hidden" | "overlap" | "leave" | "stay"
}
type Puzzle = "runner" | "duet" | "portrait"
type Action =
  | { kind: "knock"; surface: Surface }
  | { kind: "stamp"; row: Beat; side: Side }
  | { kind: "undoStep" | "resetRunner" }
  | { kind: "setTurn"; beat: Beat; value: Turn }
  | { kind: "playDuet" | "takeRelease" }
  | { kind: "setExposure"; beat: Beat }
  | { kind: "takeProof" | "discardProof" | "insertProof" }
  | { kind: "walkOut" | "answerInside" | "retake" }
  | { kind: "hint"; puzzle: Puzzle }
```

Use a discriminated union keyed by the stages below. Each later stage carries the validated upstream data. Restrict partial arrays to the input stage. Derive the guest side and position on demand from the route and duet. The caller cannot supply a successful proof or an ending.

| Stage | Additional state | Accepted transition |
|---|---|---|
| Door | 0–4 taps, active tick of prior tap | Confirm four taps → Runner |
| Runner | Signature, 0–4 wet panels, failure row if any | Legal fourth row → Table |
| Table | Legal route, four editable slots initially unset | Complete correct phrase, playback finishes → Archive |
| Archive | Validated duet, cupboard open | Acquire release and prints together → Camera |
| Camera | Release, exposure initially 4, optional proof | Insert valid proof → Farewell |
| Farewell | Committed exposure and pose | Walk onto landing for leave or answer inside for stay → Complete |
| Complete | First ending, optional replay flag | Retake → Camera in replay mode |

A puzzle module exposes pure `initial`, `apply` and `evaluate` functions. The runtime attaches a trusted tick and current contact to an action. A reducer returns the new state and ordered effects. Progression subscribes to `SignatureSealed`, `RouteLearned`, `DuetAnswered`, `ReleaseTaken`, `ProofInserted` and `EndingSeen`. No rule imports React, rendering, browser globals, storage, network or system time.

```mermaid
sequenceDiagram
  participant P as Player
  participant R as Runtime
  participant D as Duet rules
  participant C as Progression
  participant V as Guest cues
  P->>R: Slide rings, then play
  R->>D: Validate four turns against signature and seat
  alt Wrong hand or material
    D-->>R: First mismatch and reason
    R->>V: Raise linen at the offending ring
  else Correct duet
    D-->>R: Schedule four beats and guest echo
    R->>V: Dispatch each beat on its fixed tick
    R->>C: DuetAnswered after last cue
    C-->>R: Archive stage and checkpoint
    R->>V: Open cupboard, expose empty chair print
  end
```

### Tick order and effect lifetime

1. Use the Rapier fixed step at 60 Hz as the only gameplay clock. Cap catch-up at five steps per render. Clear debt on pause. Count dropped debt in the development overlay.
2. Update movement and contacts, then accept at most one queued discrete action in arrival order. Ignore repeat keydowns, stale entity IDs and actions outside the current stage. Clear outstanding input on focus change.
3. Apply the action, advance scheduled beats and commit the next snapshot. Fire effects once in order. React observes only changed fields. Use refs for camera and mesh interpolation. Save and telemetry subscribers cannot re-enter the reducer.
4. A cue has a run ID, sequence ID, ordinal, active tick, effect kind and anchor. Cancel pending cues on restart, restore or unmount. On pause freeze the tick, mute active cues and reschedule remaining ones on resume. Sound completion never advances a puzzle. Offer a skip after the first presentation of a sequence.
5. Ignore a second play or shutter action during playback. Skip and natural completion converge on one completion event. Disable irreversible interaction until the new proof is visible and the initiating input has been released.

## 3. Player and interaction

**Lifecycle.** Boot → checking → loading → ready → playing. Unsupported capability goes to instructions. Asset errors go to retry. Playing includes explore and operate. Journal, pause and settings freeze gameplay. Esc closes the inner panel first. Unexpected pointer lock loss in locked exploration pauses. Intentional release for a focused object leaves the simulation running. Hidden tabs always pause. Resume clears stale movement and reacquires input on a gesture. Completed runs end on the feedback choice.

**Motion.** Use metres, Y up, a kinematic capsule of radius 0.32 m and cylindrical half-height 0.55 m, eye height 1.60 m above feet. Start at 3.2 m/s with normalized diagonal input. Project heading onto the floor, clamp pitch to ±85°, apply gravity, resolve desired displacement through the Rapier character controller and set the next translation. Use a 0.15 m ground snap and 0.20 m maximum step as tuning defaults. No forced head bob or jump. Recover an out-of-bounds player at the most recent safe anchor.

**Selection.** A center ray reaches 2.2 m from the eye. The first opaque solid or usable proxy wins. Exclude the player, triggers and decorative cables. Walls block use. Resolve a proxy ID through a manifest entry containing room, collider, anchor, focus point, permitted commands, readable label and optional inspection content. Recheck before commit. Inspection mode freezes walking, retains the player's physical position and supports keyboard navigation. The exit sensor is active only for the leave ending.

| Entity | Interaction | Physical evidence |
|---|---|---|
| `door.wood`, `door.brass` | Choose a tap on either material | Foil dents and pulse labels |
| `hall.row.1..4`, `hall.tassel` | Stamp, backstep or reset | Wet decal and dry compression |
| `table.ring.1..4` | Tap either surface or slide a ring | Raised linen, material symbols and seated side |
| `archive.packet` | Take the release and prints | Repaired cuff, sill diagram and timer guide |
| `camera.clip`, `sill.home`, `sill.street` | Select beat, stand on a mark and expose | Scrubbable position, visible proof and large text equivalent |
| `door.slot`, `landing.exit`, `door.inside` | Commit proof, cross or answer | Door gains depth or flattens permanently for this ending |

## 4. Puzzle specifications

### 4.1 A signature the player can recognize

Accept all 16 ordered wood/brass patterns, including four identical taps. Collect three differences between consecutive active ticks. Clamp each to 15–72 ticks (0.25–1.2 s) for playback. A pause contributes zero. The accessible paced option uses 36 ticks per interval. Use distinct texture symbols, captions and material names. Playback timing is expressive only. Store the normalized intervals locally. Discard raw input timestamps. No microphone, webcam or remote copy of the signature.

### 4.2 The runner

Before row 1, the doormat provides a safe rehearsal. Show the first dry impression beside the player. On a lateral step move the impression into the vacated spot. This cue writes no row and never counts an attempt. Keep the imprint visible until the runner receives its first stamp.

Rows are numbered 1–4 from the entrance. Their trigger planes are at Z = 2.72, 1.10, −0.52 and −2.14 m. At 3.2 m/s the maximum travel per tick is about 0.053 m. The next unmarked row accepts a side when moving forward or standing in its 1.62 m band. A signed X coordinate gives left or right when 0.085 ≤ |X| ≤ 0.89 m. Walking down the centre allows exploration without marking a side. Skipping the required row gives no progress.

Backtracking undoes the last row 0.12 m beyond its seam. Guided anchors are at X = ±0.43 m, Z = 2.15 − 1.62 × (row − 1) m. The final valid guided step centres the capsule on the doorway. V toggles pitch between −1.39 and −0.34 rad. Guided steps frame the carpet and the final step looks ahead. The free walking camera stays under player control.

- Let dry[i] be the opposite of wet[i]. Require dry[1] = L, dry[2] = dry[1] and dry[4] = dry[3]. A side change between rows 2 and 3 is optional. Chair side = dry[4].
- Valid wet routes are **RRRR → left chair** and **RRLL → right chair**. Emit one dry impression on each valid row. At the first invalid prefix show an obstruction, stop further stamping and allow a backstep or full reset. Further forward movement cannot award the seat. The dining table stays inactive until a legal route is complete.
- A backstep crosses the last stamped seam in reverse and removes that row. Apply a small hysteresis strip to prevent retriggering at rest. Reset returns to the first anchor and clears only this draft. After success disable stamping and undo for the current run. Both chairs still permit both endings.

### 4.3 The duet

The guest owns odd-numbered beats at the left chair and even-numbered beats at the right. For a guest beat the required choice is gap. For each other beat it is the corresponding signature surface. Blank is distinct from gap. Disable Play until all slots are assigned. Waiting does not count as a gap.

Check in beat order. If the guest is crowded, flex the cloth under the player's ring. A spare unclaimed beat rolls the ring back. A wrong material leaves a mismatched foil mark. Retain all assignments for editing. Success plays the combined phrase, then the guest echo using the original intervals. The correct phrase is the only route into Archive. The player can reread the signature at any time.

### 4.4 The last exposure

Number marks from the camera's perspective. Curtain left = 0, HOME = 1, STREET = 2, curtain right = 3. Label the physical floor on both sides to avoid mirror confusion. For exposure after beat b count the gaps through b, **including** that beat. From the left, guest mark = gap count. From the right, guest mark = 3 − gap count. Use this same evaluation for preview, photography and checkpoint validation.

| Chair | Start | Beat 1 | Beat 2 | Beat 3 | Beat 4 |
|---|---:|---:|---:|---:|---:|
| Left | 0 | 1 | 1 | 2 | 2 |
| Right | 3 | 3 | 2 | 2 | 1 |

Read the player's pose from physical contact with exactly one clear mark. Neither mark or ambiguous contact prompts repositioning. Capture a snapshot of that pose and exposure at shutter squeeze. Lock deliberate movement only during the short exposure. Allow inspection afterwards. Never silently recompute an existing print when the player moves.

1. A guest at 0 or 3 gives **hidden**. Show the curtain edge and missing impression.
2. Equal marks give **overlap**. Show the doubled wrist.
3. With different visible marks, player on STREET gives **leave** and player on HOME gives **stay**. The proof identifies both roles before commitment.
4. Discarding a proof is free. Changing the clip requires discarding the existing proof. Insertion checks the stored result again. The form of the door, active ending sensor and checkpoint commit together.

**Worked trace.** Tap wood, brass, brass, wood. Walk RRLL. The chair on the right takes turns 2 and 4. Submit wood, gap, brass, gap. At beat 2 the guest occupies STREET. Stand HOME for the stay ending. To go out yourself, set beat 4 and stand STREET.

### 4.5 Making the unseen guest tangible

Use authored local cloth shapes for dry impressions and the cushion, a wet decal atlas for shoes, and a separate lower-angle mesh for the under-table reveal. Blend by camera height with hysteresis. The chair never becomes a solid obstacle. A cue that happens off camera leaves a persistent dent or readable print.

Compose proofs from an authored background, two role layers, sleeve variants and the curtain mask. A deterministic composition covers each valid pose and failure. Never capture the player's screen. A single reusable texture surface is enough. Avoid live mirror rendering. Reduced motion swaps long blends for settled shapes. The sound-off path retains every answer.

## 5. Saving and replay

**Current schema** · `tim.after-you.save` stores `{version: 2, chapter: "flat", run, signature: {taps, spacing}, route, read, failures, hints, progress: {part, turns, proof, activeTicks, splits?}}`. Version 1 is read as an entrance or seated checkpoint and upgraded on the next write. It may not carry a progress field. The decoder rejects records longer than 4096 characters and unknown versions. It checks the recorded taps, route and all dependencies before moving the player.

A null route restores the hallway entrance. The seated restore uses Z = −4.94 m. Before the archive, saved turns are empty. Later checkpoints require the unique correct duet for the saved signature and seat. Only farewell and completion include a proof. A fresh evaluation must agree with both its result and guest mark. An open door, drafts, playback, sensitivity, hint visibility and even spacing are transient. Active ticks advance at 60 Hz until completion, so a reload loses time since the last write. The slot compares the prior stored text before each write. This detects most conflicting tabs without promising atomic writes. Confirmed restart clears only this key.

The optional splits array records cumulative ticks on entry, the fourth wet stamp, duet success, release pickup, proof insertion and completion. The decoder checks the length against the current stage, requires sorted nonnegative integer ticks and rejects future values. Builds without timing data remain usable. The timer starts with the first tap and excludes pause, inspection, hidden time and retakes. The credits subtract adjacent values. A replay cannot append new splits.

The separate key `tim.after-you.options` stores quality, reduced motion, contrast, large text, mute and two gains in the range 0–1. Unavailable storage leaves controls operational for the current session. Invalid fields fall back to defaults. Clearing a chapter preserves options.

**Full chapter target**

One JSON envelope under `tim.after-you.save`. Version, chapter revision, run ID, milestone, active ticks, attempt and hint counts plus the milestone data below. Validate strictly, recompute dependencies and reject contradictory records. Keep it below 4 KiB. Store accessibility settings separately. Browser storage is the only place the guest's pattern persists.

| Milestone | New retained data | Safe restore |
|---|---|---|
| Arrival | None | A outside the door |
| Signature | Four taps and three normalized spacings | B on the doormat before row 1 |
| Seated | Valid wet route | C, correct chair occupied, empty duet editor |
| Answered | Correct four turns | D, open cupboard |
| Prepared | Release and contact sheets acquired | E, ready for a new proof |
| Committed | Exposure and pose, recomputed outcome | F, appropriate ending interaction available |
| Complete | First outcome and completion flag | Credits with optional retake |

Write on first arrival at a stable milestone. Reloading a partial puzzle returns to the last safe stage and never replays achievement events. The retake uses an in-memory copy of Prepared, preserving Complete on disk. Suppress progression analytics in retake mode. New Game requires explicit replacement. Unknown or corrupted data stays untouched until replacement. Storage failure keeps the run playable with a warning. Stop overwriting on a conflicting tab. Do not store live colliders, unbounded cue histories or a camera pose.

## 6. Verification plan

| ID | Exercise | Assertion |
|---|---|---|
| G01 | All 16 signatures, long pauses and paced playback | Surface order preserved. Timing clamped. No accuracy score. |
| G02 | All 16 wet routes, reverse seams and reset | Exactly RRRR and RRLL succeed. One seat event. Obstruction can be undone. |
| G03 | Every signature × chair × 81 complete phrases | Exactly one phrase per pair. Incomplete slots never submit. |
| G04 | All shutter beats and poses for every valid duet | Both outcomes available for every history. Preview, proof and validation agree. |
| G05 | Hidden, overlap, change clip, discard and double insertion | No invalid ending, no accidental commitment, one ending sensor enabled. |
| G06 | Both epilogues and retake | Both finish. Retake never duplicates completion or destroys the first outcome. |
| G07 | Restore every milestone and inject an inconsistent phrase | Restore valid data silently. Preserve an unsupported save. |
| G08 | Hide tab during a duet, skip at last beat, restart during cue | No doubled beats, stale cue, held key or lost progression. |
| G09 | Keyboard-only play, audio muted, reduced motion and Low | All decisions readable, including seat and exposure. |
| G10 | Identical tick-stamped inputs at 30/60/120 render fps | Same state and event order without dropped simulation debt. |
| G11 | Reach through a wall or use the table early | No unauthorized action or dead end. |
| G12 | Decline analytics or disconnect Express after loading | Both endings playable. No pattern, intervals or spatial trace sent. |

Use Vitest for pure transitions and Playwright for real input, journal, reload, both endings and feedback. Check pointer lock, comfort and the visibility of cloth cues on actual integrated graphics. These are test specifications. The separate design enumeration in the [review guide](../README.md) checks formulas only.
