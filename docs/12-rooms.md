# SNAPLINE multiplayer

## Play a round

From the repo root, run `npm.cmd ci` on a fresh checkout and `npm.cmd run dev:rooms`. Open [the game](http://127.0.0.1:3000/) in two browser windows. This command starts the web app and the room service on loopback. Use the [production setup](deploy.md) for separate devices.

1. Pick one of four arenas. Choose **Multiplayer**, enter a call sign, then choose **Create room**.
2. Share the six-character code. Guests enter the code and select **Join room**. A blank call sign gets a generated guest name. The host's arena applies to everyone.
3. With 2–7 players present, the host selects **Start match**. A three-second countdown reveals the roles. One player skates and everyone else flies.
4. The skater starts with four shields. Score 4 + 2 cuts per drone pilot before 60 seconds expire. For example, a duel needs six cuts. The drones win on timeout or when the skater loses the last shield. Cut pilots return after 1.35 seconds.
5. The host can choose **Rematch**. The server draws roles independently each round, so a player can get the same role again. **Pause** releases your controls while others keep playing. **Leave** disconnects you.

| Action | Keyboard | Touch |
|---|---|---|
| Move and steer | W/S and A/D or arrow keys | Left stick |
| Dash | Shift | Dash |
| Skater cable | Hold Space, release on cyan | Hold Cable, release on Cut |
| Skater jump | E or right click | Jump |
| Drone fire | Hold Space | Hold Fire |
| Drone face skater | E or right click | Turn |

On drone radar, cyan marks the skater. A drone can ram the skater or fire a bolt. Firing locks the shot toward the skater's current position. The warning line gives the skater time to evade or cut the shooter. A dash can cut a drone without taking contact damage.

## High-level design

| Component | Responsibilities |
|---|---|
| Next.js page | Arena selection, room form, player list, role reveal, result and rematch controls |
| Browser engine | Local input, camera, 3D rendering, radar, audio and interpolation. In solo it also advances the game clock. |
| Express HTTP server | Accepts the WebSocket upgrade on `/live` at the configured browser origin. Both the local room service and the full API attach the same room handler. |
| Room handler | Owns membership, host permissions, role draws, match clock and authoritative simulation. Accepts only player controls during play. |
| Shared TypeScript package | Defines the protocol and a single fixed-step simulation for solo and online play. |

The browser connects to the API directly. Solo starts without opening a socket. No room, call sign, match result or input history is saved to MongoDB. Solo high scores remain local. A room is private to people with its code, with no identity verification or account recovery. Share codes only with intended players.

## Low-level design

### Room lifecycle and protocol

`packages/contracts/src/room.ts` defines the messages. `apps/api/src/rooms.ts` keeps a map keyed by room code. Each connection owns a numeric seat, a current control state and the time of its last input.

| Message | Direction | Behavior |
|---|---|---|
| `create` | Client → API | Validate arena and trimmed name of 1–16 characters. Generate a unique random code and make the creator host. |
| `join` | Client → API | Check code, capacity, phase and case-insensitive name uniqueness. A new arrival after the result returns everyone to the lobby. |
| `start` | Client → API | Only the host can start from lobby or finished with at least two players. Shuffle seats with Node's randomInt, take one skater and deploy the remaining pilots. |
| `input` | Client → API | Apply bounded steering and drive, capped look deltas and boolean actions to the sender's seat. Ignore client positions and scores. |
| `room` | API → Client | Send the roster, recipient seat, host, arena, skater, phase and winner on transitions. |
| `frame` | API → Client | Send the shared run, countdown and effects since the last broadcast. |
| `error` | API → Client | Display a rejected action, for example an unknown code or an attempt to join during play. |

An active round goes from lobby to countdown to match to finished. No new players can join during countdown or match. The oldest remaining seat inherits hosting. If the skater leaves or fewer than two players remain, the game returns to lobby. Another pilot leaving removes that drone and its pending shot. The original cut target stays fixed for the round. An empty room is deleted.

### Timing and combat

- `packages/contracts/src/run.ts` advances physics in 1/60 second steps. Solo seeds independent flank and thrust variation per drone. Variation ramps up after 1.2 seconds so the opening alignment remains useful for learning the cable. Tests can supply a fixed seed.
- Online, each drone has a pilot with heading, speed, dash timer, reload and respawn delay. There are no AI substitutes. The server rotates firing priority among eligible pilots. A 0.72 second warning, 1.05 second shared firing interval and 3.2 second individual cooldown keep one warning visible at a time. A cut cancels a pending shot. A launched bolt keeps travelling.
- The engine sends inputs at up to about 30 Hz and clears controls on pause. After 500 ms without input the API returns that seat to neutral. The server broadcasts at 20 Hz. The browser blends adjacent positions and angles over 50 ms and skips blending when a cut moves a drone to its respawn point.
- The API limits inbound messages to 1 KiB and 90 per second per connection. It skips frames for sockets with at least 64 KiB queued. Capacity guards are 100 rooms and 320 clients per process. Production capacity still needs load testing.
- A 15 second heartbeat drops unresponsive sockets and expires inactive lobbies or results after approximately 15 minutes. A dropped player can join again between rounds. There is no seat recovery during play.

### Verification and limits

Run from the repo root with ports 3188 and 4000 free and no production `API_ORIGIN` configured for the local build.

```powershell
npm.cmd run check:web
npm.cmd run check:api
npm.cmd run build
npm.cmd run test:e2e --workspace apps/web -- multiplayer.spec.ts snapline.spec.ts mobile.spec.ts arenas.spec.ts
```

Unit tests exercise seeded pursuit, pilot movement, rotating fire, respawn, wins and interpolation. Socket tests cover origin checks, capacity, host transfer, role assignment, late joins and input validation. The browser test runs a desktop and a touch-sized client through a complete match, rematch and departure.

Keep the API at one instance until room routing and shared state exist. A restart clears the room map. Input responsiveness depends on the network round trip and interpolation delay. Browser tests use loopback. They do not establish internet latency, device thermals or capacity under production load.
