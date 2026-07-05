# Skybound Runner

A 3D arcade sky-runner built with React, TypeScript, Three.js (React Three Fiber) and Vite. No external assets — everything is geometry, lights, shaders and Web Audio.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

Production build:

```bash
npm run build
npm run preview
```

## Controls

| Action | Keys |
| --- | --- |
| Move left / right | A / D or Arrow keys |
| Jump (press twice for double jump) | Space, W, or Up Arrow |
| Pause / resume | P or Esc |
| Restart | R |

Touch devices get on-screen left/right/jump buttons automatically.

## How it works

- **Simulation vs rendering.** `src/game/engine.ts` is a pure-TS class that owns the world: segments, obstacles, coins and player physics, all in mutable data. React Three Fiber components read from it each frame to position meshes. The Zustand store (`useGameStore.ts`) holds only UI-facing state (phase, score, best), so React re-renders the HUD, never the 3D scene.
- **The loop.** One `useFrame` in `Game.tsx` calls `engine.update(dt)` while playing: world scrolls toward the player (the player stays at z = 0), jump physics integrate with coyote time and jump buffering, collisions resolve, segments recycle. HUD sync is throttled to ~8 Hz.
- **Restart.** The scene is keyed by `runId`; restarting remounts everything, so there are never duplicated listeners, timers or stale collision state.
- **Generation.** Segments spawn ahead and are removed behind, keeping ~16 alive. Patterns (low bars, tall blocks, gaps, narrow platforms, moving barriers) unlock by distance and are weighted by difficulty. A hard segment is always followed by an easier one, gaps are capped below jump distance, and tall blocks always leave an open lane. Coin lines and arcs double as path hints.
- **Collision.** AABB volumes for obstacles, lane-strip lookup for ground (with edge forgiveness), a previous-frame guard against tunneling, and a clamped dt for lag spikes.

## Tuning difficulty

Everything lives in `src/game/constants.ts`:

- `SPEED.START / MAX / RAMP` — forward speed curve
- `PHYSICS.JUMP_VELOCITY / GRAVITY / COYOTE_TIME / JUMP_BUFFER / MAX_JUMPS` — jump feel (set `MAX_JUMPS: 1` to disable double jump)
- `DIFFICULTY.FIRST_* ` — the distance at which each obstacle type unlocks
- `DIFFICULTY.MAX_GAP` — hard cap on gap size
- `SCORE.PER_COIN / PER_METER` — scoring weights

## Known limitations / ideas

- Obstacle variety could grow: rotating beams, falling platforms, speed pads.
- The bundle includes all of three.js (~275 KB gzipped); code-splitting or a slimmer import set would shrink it.
- Audio is synthesized beeps; a tiny procedural music loop would add atmosphere.
- Power-ups (magnet, shield) and a combo multiplier are natural next steps.
