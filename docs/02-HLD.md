# High-level design · After You

**Architecture** · [Project status](../README.md) · [Chapter](01-game-design.md) · [Game LLD](03-LLD-game.md) · [Services LLD](04-LLD-services.md)

## 1. System boundary

**Phase 6 implementation** · [0.6.0](10-phase-6.md) connects the complete chapter to a separate Node.js + Express application. Players can still finish without an API or account.

The frontend uses a Next.js rewrite to reach Express on loopback during development. Express validates requests against shared Zod schemas, resolves a consenting browser through an opaque cookie, and writes to four MongoDB collections. Prisma 8 and the MongoDB driver share one connection pool. A unique run index and two event indexes protect the data against replay. TTL indexes expire raw records. A feedback request can stand alone. The dashboard accepts an operator bearer token and holds it only in page memory. A missing key disables reports.

The single-process pilot uses one shared rate limit at the proxy boundary. Before public launch, provision deployment access control, distributed throttling, separate pilot credentials, retention monitoring and a TLS preview. Test the hosted rewrite and restore a backup before collecting pilot data.

A single player runs a complete, locally authoritative simulation on a desktop browser. Next.js serves the frontend only. A separate Node.js + Express service owns every application API, including optional measurement, reporting and feedback. A routing rule exposes both applications at the same browser origin. After essential assets load, the player can reach the exit if the network or database goes down. A cold offline launch is outside this milestone.

**Success** means a new player can explain how the guest learned their knock, choose who leaves the flat, recover from a mistake, resume after a refresh and finish in roughly 10–15 minutes on an everyday laptop. A passing frame budget alone cannot establish playability.

| Decision | Basis |
|---|---|
| Planning review before implementation, interactive horror puzzles, Next.js frontend only, Node.js + Express backend, integrated graphics | Confirmed by owner |
| Browser-first, proposed stack, 3 related puzzles, 6 zones, 20–30 pilot players | Project brief |
| After You, responsive cloth and sound, recoverable mistakes, optional hints, one local save per browser profile, explicit analytics opt-in, no accounts, desktop keyboard and mouse | Proposed defaults for review |
| Difficulty, frame rate, asset size, pilot outcomes and delivery effort | Hypotheses to measure |

## 2. Components and trust boundaries

### Current playable path

One mounted game owns one view store and one story store. A new session validates the local checkpoint before creating the scene. The same story instance receives door gestures, guided steps and world coordinates from the Rapier capsule. A pure rule checks each path. On success the story supplies the chosen side to the dining room and the complete route to the save slot. Both scenes share one canvas and player. Replacing the solid door and its colliders opens the passage without resetting the camera or the player body.

During a run the door pulses, chair movement and automatic reply share a 60 Hz simulation clock. A directional Web Audio layer follows committed state. Visual feedback remains available when muted. The separate Sound recordings could not be downloaded. Buttons, keyboard, light pulses, text and geometry expose the same puzzle decisions. An in-memory event list supports test assertions. No recording or network service receives the knock or trail.

### From the table to the last print

The table, archive, portrait and exit share the player capsule and a single Rapier world. Separate collision gates open on a successful duet, release pickup and confirmed Street ending. A parallel passage leads from the drawer back toward the entrance. Guided travel targets the current station and reports the same position as walking. This keeps the play space continuous while supporting players who prefer direct puzzle interaction.

The close-up views are native dialogs. React displays an SVG print assembled from the frozen pose, guest position and curtain state. The browser never requests access to a real camera. The story evaluates each exposure, checks it again before commitment and validates stored results on load. The first completion remains on disk during a retake. Version 1 users can continue into the new chapter.

```mermaid
flowchart LR
    Knock --> Runner --> Seat --> Duet
    Duet -->|Shared beats and echo| Drawer
    Drawer -->|Cable release| Camera
    Camera --> Proof
    Proof -->|Discard| Camera
    Proof -->|Commit| Sill
    Sill -->|Home| Tap
    Sill -->|Street| Cross
    Tap --> Credits
    Cross --> Credits
    Credits -->|Retake in memory| Camera
```

### Rendering and feedback in Phase 5

The game loads the two static hallway variants, dining room, gallery, stairwell and a 3D coat once. The loading screen waits for the scene and material programs. The fourth correct step switches visible groups and collision boundaries. Keeping five point lights throughout avoids changing the shader program for every material at that moment. The light controller ranks nearby sources, excludes the separate stairwell and fades the last slots near a changeover.

The player chooses a pixel budget for the WebGL canvas. Text stays at native browser resolution. Balanced is the default, Low also removes moving rain, and an explicit reduced-motion option holds the final poses. Automatic quality switching remains a design proposal.

One browser audio context belongs to one game session. It starts after user interaction. The directional cue reflects the trail, chair and photograph state. Muting or losing audio support never disables a command. User preferences persist separately from chapter checkpoints. Optional per-stage timing stays in the checkpoint and only appears in the credits. No third-party analytics or remote storage is involved.

### Full architecture with planned services

```mermaid
flowchart TB
    subgraph Browser["Player browser · untrusted by services"]
      UI["React shell, settings, HUD"] --> IN["Input and interaction resolver"]
      IN --> SIM["Game runtime · fixed steps"]
      SIM <-->|"motion and queries"| PH["Rapier world"]
      SIM -->|"commands and ticks"| RULES["Guest, puzzle rules and progression"]
      RULES -->|"committed snapshots"| VIEW["Three.js / R3F scene and sound cues"]
      RULES -->|"changed fields"| Z["Zustand UI projection"]
      Z --> UI
      RULES -->|"checkpoints"| CP["Versioned local save"]
      CP -->|"validated restore"| SIM
      RULES -->|"domain events"| OUT["Optional bounded analytics queue"]
      UI -->|"lifecycle and feedback"| OUT
    end
    subgraph Web["Frontend · apps/web"]
      WEB["Next.js · pages and assets"]
      REPORT["Dashboard UI"]
    end
    EDGE["Same-origin routing · /api/*"]
    subgraph Backend["Backend · apps/api"]
      API["Node.js + Express · middleware and routers"]
      SVC["Sessions, ingestion, feedback, reporting"]
      REPO["Repository adapters · Prisma"]
      API --> SVC --> REPO
    end
    WEB --> UI
    WEB --> VIEW
    WEB --> REPORT
    OUT -->|"Optional HTTPS"| EDGE
    ADMIN["Operator"] --> REPORT
    REPORT -->|"Request aggregates"| EDGE
    EDGE --> API
    REPO --> DB[("MongoDB Atlas")]
```

**Ownership rule.** Only the runtime commits gameplay changes. A carpet impression, a physics contact, a HUD component and an HTTP response can each request or reflect an action. None can independently mark a puzzle solved. Express owns accepted telemetry and reports. The chosen knocks and their timing, the path, table arrangement, proof layers and chosen pose stay on the device.

**What must load before play.** Include the traversable shell, colliders, guest cues, legible material and floor labels, captions, ending and a lightweight representation of every room in the essential bundle. Stream optional detailed meshes, high-resolution materials and additional effects later. A failed detail request leaves the lightweight scene playable. Block entry and offer retry if an essential asset is missing.

### Entry points

| Entry | Rendering and responsibilities | On failure |
|---|---|---|
| `/` | Server-render title, premise, Play, actual captured gameplay when available, requirements and about. No game import or speculative game prefetch on this route. | Static instructions still readable |
| `/game` | Server delivers shell. Client boundary loads canvas, Rapier and room assets. React overlays handle access, settings and pause. | Retry, lower quality, troubleshooting or return to landing |
| `/feedback` | Accessible form available after completion or early exit. No 3D dependency. | Keep the draft in memory, show explicit retry |
| `/dashboard` | Next.js renders the dashboard shell. Only Express may release private aggregates after operator authorization. | Empty access-denied view. Never embed private data in generated HTML. |
| `/api/sessions`, `/api/analytics`, `/api/feedback` | Express routers validate with Zod and call backend services. | Measurement can fail independently. Preserve draft feedback. |
| `/api/reports/summary` | Express verifies operator access, scopes the pilot cohort and returns aggregates. | Deny by default and disable caching. |

### Dependency direction

Use one Git repository with npm workspaces and two independent applications. Frontend paths below are relative to `apps/web/`. The frontend imports no backend modules. Shared public request types may live in `packages/contracts/` once both apps need them.

- `src/game/core`, `puzzles` and `progression` contain TypeScript data, rules and tests. No React, browser globals, database, Three.js or clock imports. The simulation receives ticks and commands.
- `src/game/engine` owns the clock and composes the rules with player, physics, save and telemetry adapters. One runtime instance per mounted game. No shared mutable process singleton for player state.
- `src/components/game` binds named objects to committed values. `src/store` exposes narrow UI selectors. Camera poses, cloth blends and sleeve motion use references and interpolation.
- `apps/api/src/routes` translates HTTP into service calls. `apps/api/src/services` depends on repository interfaces. `apps/api/src/repositories` and `apps/api/src/lib` own persistence details. The frontend contains no API handlers, database clients, service secrets or backend Server Actions.
- A manifest of entities and attached capabilities is enough for six zones. Add a general entity framework only if profiling or repeated problems justify it.

## 3. Decisions and trade-offs

| Choice | Why it fits | Cost or alternative considered |
|---|---|---|
| Next.js App Router, React, strict TypeScript, Tailwind, shadcn/ui | One frontend for the landing page, game, feedback and dashboard. DOM controls keep story clues accessible. | The browser-only scene needs a deliberate lazy-loading boundary. |
| Three.js with React Three Fiber and selected Drei helpers | Declarative scene composition, reusable glTF loading and direct access to meshes where updates are frequent | An imperative scene would give explicit lifetime control. R3F requires discipline around subscriptions, effects and disposal. |
| Rapier for spatial behavior, fixed-step TypeScript for the guest | Physical movement feels grounded. A few explicit rules let us test every knock, route, phrase and outcome. | Authored cloth shapes avoid full cloth simulation. The animation must respond exactly where the player left room. |
| Immutable rule transitions and scoped Zustand projection | Tests can replay inputs. Menus subscribe only to visible changes. | A single store for every transform would mix frame data with UI work. A second mutable gameplay copy would drift. |
| One browser-local versioned checkpoint | Small writes at discrete milestones and no authentication dependency | IndexedDB or cloud saves become useful for larger payloads or cross-device continuity. Clearing browser data loses the save. |
| Node.js + Express, strict TypeScript, Zod, Prisma and MongoDB Atlas | Independent API deployment, middleware and integration tests. A single backend owns access checks and database credentials. | Two deployments require contract tests, proxy verification and a connector compatibility check. |
| Blender-authored GLB kits, baked lighting, selective motion | Reuse joinery and furniture while reserving detail for cloth, brass, paper and the repaired cuff | Fully dynamic lighting and unique 4K materials would consume fill rate and memory. Blockout art is temporary. |

### Routing and deployment boundary

Propose two Vercel projects from the same repository. Serve the UI from `apps/web` and the [Express application](https://vercel.com/docs/frameworks/backend/express) from `apps/api`. An [external rewrite](https://vercel.com/docs/routing/rewrites) forwards `/api/:path*` to the paired API deployment with the prefix intact. Local development uses the same path contract with web on port 3000 and Express on 4000. The proxy only routes requests. Express enforces origin, authentication, body limits and validation even when reached directly. Verify cookies and no-store headers through the deployed proxy. Do not expose a production database to a preview frontend.

### Compatibility checks before locking dependencies

The Phase 1 environment has Node 22.18.0, npm 11.6.4 and Git 2.41.0. Blender was absent from PATH. See [Phase 1 results](05-phase-1.md) for the installed frontend versions and production checks.

1. Use the [Next.js installation guidance](https://nextjs.org/docs/app/getting-started/installation). Keep browser-only imports behind a Client Component using [Next.js lazy loading](https://nextjs.org/docs/app/guides/lazy-loading). A server-rendered shell can coexist with a browser-only game.
2. Start with React and React DOM 19, [R3F 9](https://r3f.docs.pmnd.rs/getting-started/installation) and [React Three Rapier 2](https://github.com/pmndrs/react-three-rapier#readme). Check peer ranges for Three, Drei and Next before installing. Commit the working npm lockfile. Never force a peer conflict through.
3. The [Three.js WebGL renderer](https://threejs.org/docs/pages/WebGLRenderer.html) requires WebGL 2. Test actual context creation, WASM initialization and context loss. Browser version alone is insufficient.
4. Confirm the selected Express release and Node runtime, exercise [Express routing](https://expressjs.com/en/guide/routing/) with injected test repositories, then test the deployment entry and proxy on preview.
5. The [Prisma support matrix](https://www.prisma.io/docs/orm/supported-versions) lists MongoDB as Early Access in v8. [Prisma's MongoDB guidance](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mongodb) rules out v7. Follow the [MongoDB quickstart](https://www.prisma.io/docs/prisma-orm/quickstart/mongodb) for the selected release. Verify the installed registry versions, Node runtime, Atlas tier, indexes, atomic writes and Vercel packaging on a disposable preview database before committing to a persistence implementation. Route a failed check back to design review. Keep local play independent throughout.

## 4. Runtime data flow

**Implemented through Phase 2.** The [player build](06-phase-2.md) uses a 60 Hz Rapier capsule, an interpolated eye anchor, a session-scoped Zustand view and a center ray tested against rendered geometry. Pausing or inspecting freezes physics. The remaining puzzle, persistence and reporting steps describe the planned chapter.

1. Boot checks platform capabilities, reads settings and validates a local checkpoint. The room becomes ready when essential meshes, collision and readable controls are available. Resume requires an explicit user gesture.
2. A ray hits a labeled entity. The input adapter constructs a command. Rules validate location, mode, interlocks and current state, then compute a complete next snapshot.
3. Each step resolves movement, seam crossings, the active puzzle, scheduled cues and progression. The saved dry route selects the guest’s chair. The chair assigns missing beats. Those beats determine the guest’s position in the final photo. Only inserting a valid proof commits an ending.
4. The rendered world reads the committed state. Sound and captions receive the same edge. Checkpoints and optional analytics consume events separately. Neither storage nor networking blocks the next simulation tick.
5. On pause, tab hide or focus loss, input clears, simulation and active-time measurement stop, and the last safe state remains available. Returning requires Resume. Exit tears down listeners and scene resources.

## 5. Laptop performance plan

These are **initial budgets**. The [first hallway measurements](05-phase-1.md) cover a stationary view. Use one real integrated-graphics Windows laptop on mains power as the reference for the full chapter. Record CPU, GPU, RAM, resolution, browser build and power mode locally with the benchmark.

| Measure | Proposed budget | Measurement and action |
|---|---|---|
| Smoothness | Target 60 fps at 1280 × 720 internal resolution. Budget 16.7 ms per frame. On Low aim for p95 ≤ 33.3 ms and median ≤ 16.7 ms. | Production build, 10 s warm-up, three 60 s routes through the busiest view in Chrome and Firefox. Report median, p95 and stalls above 100 ms separately. |
| Load | ≤ 6 MiB compressed for initial play route including JS, WASM and essential art. Aim for ready within 6 s on 20 Mbps, 50 ms RTT cold cache. | Save network waterfall and navigation-to-ready marks. Separate transfer, shader compilation and WASM startup. Load optional detailed room meshes before sight lines open. |
| Draw workload | Low starts at ≤ 120 visible draw calls, ≤ 180k visible triangles and ≤ 128 MiB estimated resident texture data | Sample renderer statistics at E looking toward D. Inspect material splits, cull hidden pieces, instance repeated hardware, account for mipmaps. |
| CPU and memory | Target ≤ 4 ms p95 per fixed step including Rapier. Five enter/exit cycles should plateau after warm-up. | Profile the main thread and compare live textures, geometries, listeners and heap after disposal. Track dropped simulation debt. |

**Quality ladder.** Start at Balanced, cap device pixel ratio at 1 and cap internal pixels to the reference budget. Use baked occlusion and a single selective shadow caster. On Low disable dynamic shadows, dust and post-processing, then reduce resolution toward 960 × 540 while keeping DOM text native. High may raise render resolution and shadow detail on request. Offer a manual override. Auto mode lowers one tier after two consecutive 5 s windows above 25 ms median frame time and does not oscillate back during a run. Never alter puzzle timing, clue visibility or collision by tier.

**Asset contract.** Work in metres, Y up on export, named pivots at hinges and joints, separate collision proxies and interaction anchors. Author a modular wall kit, a close-up textile kit and a large-format camera. Prefer shared 1K material sets with a 2K exception for the close-up fabric and portrait atlas. Compare Meshopt and KTX2 transfer savings against decode time in preview. Keep license and attribution records. Staging must catch missing anchors, wrong scale, absent files and unreadable textile cues on Low.

## 6. Reliability, privacy and operations

| Risk | Observable warning | Mitigation and release check |
|---|---|---|
| The guest reads as a scripted scare | Players miss that their path and signature change the response | Immediate dry prints, raised rings and a scrubbable exposure preview. Observe three new players before final art. |
| Soft lock after a fault or reload | No actionable prompt or impossible combination of flags | Validated stages, reversible proof and runner drafts, stable checkpoints, enumerated settings and recovery tests |
| Slow frames, heavy load or GPU reset | Long frames in the central view, blank screen after backgrounding | Quality ladder, measured art budgets, context-loss pause and remount from checkpoint with a plain HTML fallback |
| Browser focus or audio policies | Stuck movement, unexpected pause, silence | Explicit entry gesture, unlocked controls, clear keys on blur, caption every essential cue |
| Repeated or missing telemetry | Duplicate completions, late events or unexplained funnel gaps | Stable IDs, bounded retries, server deduplication and sample coverage shown on reports |
| Incompatible persistence or leaked secrets | Preview build or data contract fails | Server-only environment, isolated test database, capability check and a public-client bundle review |
| Art production exceeds schedule | Cloth response looks weightless or disappears on Low | Approve one carpet impression and a single cuff close-up first. Reuse shape variants in the rest of the flat. |

**Deployment sequence for later phases.** Store source and lockfile in GitHub. Require type, unit, integration, browser and production-build checks. Use separate Vercel preview and production variables, origins and Atlas databases. Test anonymous writes, denied dashboard access and gameplay with the API offline on preview. Deploy a backwards-compatible Express API first, exercise the existing frontend against it, then promote the new Next.js build over HTTPS. Verify actual production in Chrome and Firefox with tagged smoke sessions excluded from pilot reports. Share the pilot link only after those checks.

**Rollback.** Keep the previous working deployment, asset paths and event decoder available. Disable ingestion first for a write fault. Roll back the affected project. If both need rollback, restore the previous frontend first while the compatible API is still live, then restore Express. Verify API routing, an existing save and accepted events. Keep schema changes additive through the rollback window. Restoring the app does not reverse data writes. Rehearse any data recovery on an isolated copy before a production change.

**Growth triggers.** Split reporting or ingestion from the Express service if either needs independent scaling. A PostgreSQL move would require explicit ID mapping, payload transformation, constraints, backfill, index redesign and count reconciliation before cutover. No second database is planned for the pilot.
