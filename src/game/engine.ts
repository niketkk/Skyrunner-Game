/**
 * Pure-TypeScript game simulation. Owns all world/player data in mutable
 * structures; React components only read from it to sync mesh transforms.
 * No DOM, no three.js objects in here — easy to reason about and test.
 */
import {
  LANES,
  LANE_COUNT,
  LANE_WIDTH,
  SEGMENT,
  PLAYER,
  PHYSICS,
  SPEED,
  WORLD,
  DIFFICULTY,
  SCORE,
} from "./constants";

export type ObstacleKind = "low" | "tall" | "mover";

export interface Obstacle {
  kind: ObstacleKind;
  /** local z within the segment (0 = far edge of segment) */
  z: number;
  x: number; // world-space x (movers update this each frame)
  y: number; // base height (platform surface)
  w: number;
  h: number;
  d: number;
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
}

export interface Coin {
  lane: number;
  z: number; // local z within segment
  y: number; // height above platform surface... stored as absolute y
  taken: boolean;
  takenAt: number; // engine time when collected (for pop animation)
}

export interface Segment {
  id: number;
  startZ: number; // far edge (most negative when ahead of player)
  length: number;
  platformLen: number; // platform occupies [startZ, startZ + platformLen]; rest is gap
  lanes: boolean[]; // which lane strips exist (narrow platforms remove some)
  raised: number; // platform surface height
  obstacles: Obstacle[];
  coins: Coin[];
}

export interface PlayerState {
  x: number;
  y: number;
  vy: number;
  vx: number; // derived, for lean animation
  targetLane: number;
  grounded: boolean;
  jumpsUsed: number;
  lastGroundedAt: number;
  jumpBufferedAt: number;
  lastJumpAt: number;
  lastLandAt: number;
  dead: boolean;
  deathReason: "fall" | "hit" | null;
}

export interface EngineEvents {
  onCoin: (x: number, y: number, z: number) => void;
  onJump: (double: boolean) => void;
  onLand: (x: number, y: number) => void;
  onGameOver: (reason: "fall" | "hit") => void;
}

let nextSegmentId = 1;

export class Engine {
  time = 0;
  distance = 0;
  coinsCollected = 0;
  speed = SPEED.START;
  segments: Segment[] = [];
  /** bumped whenever segments are added/removed so React can re-render the list */
  segmentsVersion = 0;
  player: PlayerState = {
    x: LANES[1],
    y: PLAYER.START_Y,
    vy: 0,
    vx: 0,
    targetLane: 1,
    grounded: true,
    jumpsUsed: 0,
    lastGroundedAt: 0,
    jumpBufferedAt: -10,
    lastJumpAt: -10,
    lastLandAt: -10,
    dead: false,
    deathReason: null,
  };

  private events: EngineEvents;
  private lastPatternHard = false;
  private lastRaised = 0;

  constructor(events: EngineEvents) {
    this.events = events;
    // Safe starting runway: three plain segments under and ahead of the player.
    let z = 6; // front edge of first segment sits behind the player
    for (let i = 0; i < 3; i++) {
      const seg = this.makePlainSegment(z - SEGMENT.LENGTH);
      seg.coins = [];
      this.segments.push(seg);
      z -= SEGMENT.LENGTH;
    }
    this.fillAhead();
  }

  get score(): number {
    return Math.floor(
      this.distance * SCORE.PER_METER + this.coinsCollected * SCORE.PER_COIN
    );
  }
  get level(): number {
    return 1 + Math.floor(this.distance / SCORE.LEVEL_EVERY);
  }

  // ---------- Input ----------
  moveLeft() {
    if (this.player.dead) return;
    this.player.targetLane = Math.max(0, this.player.targetLane - 1);
  }
  moveRight() {
    if (this.player.dead) return;
    this.player.targetLane = Math.min(LANE_COUNT - 1, this.player.targetLane + 1);
  }
  jump() {
    const p = this.player;
    if (p.dead) return;
    const now = this.time;
    const canCoyote = now - p.lastGroundedAt <= PHYSICS.COYOTE_TIME;
    if (p.grounded || canCoyote) {
      this.doJump(false);
    } else if (p.jumpsUsed < PHYSICS.MAX_JUMPS) {
      this.doJump(true);
    } else {
      p.jumpBufferedAt = now; // remember the press; fires on landing
    }
  }
  private doJump(double: boolean) {
    const p = this.player;
    p.vy = PHYSICS.JUMP_VELOCITY * (double ? 0.92 : 1);
    p.grounded = false;
    p.jumpsUsed = double ? 2 : 1;
    p.lastJumpAt = this.time;
    p.lastGroundedAt = -10; // consume coyote
    this.events.onJump(double);
  }

  // ---------- Main update ----------
  update(rawDt: number) {
    const dt = Math.min(rawDt, PHYSICS.MAX_DT);
    if (this.player.dead) return;
    this.time += dt;

    this.speed = Math.min(SPEED.MAX, SPEED.START + this.distance * SPEED.RAMP);
    const dz = this.speed * dt;
    this.distance += dz;

    // World scrolls toward the player (player stays at z = 0).
    for (const seg of this.segments) {
      seg.startZ += dz;
      for (const o of seg.obstacles) {
        if (o.kind === "mover") {
          o.x =
            Math.sin(this.time * (o.moveSpeed ?? 2) + (o.movePhase ?? 0)) *
            (o.moveRange ?? LANE_WIDTH);
        }
      }
    }

    this.updatePlayer(dt);
    this.checkObstacles();
    this.checkCoins();
    this.recycleAndGenerate();

    if (this.player.y < WORLD.DEATH_Y) this.kill("fall");
  }

  private updatePlayer(dt: number) {
    const p = this.player;

    // Horizontal: smooth exponential approach to the target lane.
    const targetX = LANES[p.targetLane];
    const prevX = p.x;
    const k = 1 - Math.exp(-PHYSICS.LANE_LERP * dt);
    p.x += (targetX - p.x) * k;
    p.vx = (p.x - prevX) / Math.max(dt, 1e-6);

    // Vertical physics.
    const prevY = p.y;
    p.vy += PHYSICS.GRAVITY * dt;
    p.y += p.vy * dt;

    const groundY = this.groundHeightAt(p.x);

    if (groundY !== null) {
      if (p.grounded) {
        // Step up small height changes (raised platforms) or follow the floor.
        if (groundY - p.y <= PHYSICS.STEP_UP && groundY >= p.y - 0.3) {
          p.y = groundY;
          p.vy = 0;
          p.lastGroundedAt = this.time;
        } else if (groundY < p.y - 0.3) {
          // Floor dropped away beneath us: start falling.
          p.grounded = false;
        }
      } else if (p.vy <= 0 && p.y <= groundY && prevY >= groundY - 0.9) {
        // Landing (prevY guard prevents popping up through a platform).
        p.y = groundY;
        p.vy = 0;
        p.grounded = true;
        p.jumpsUsed = 0;
        p.lastGroundedAt = this.time;
        p.lastLandAt = this.time;
        this.events.onLand(p.x, p.y);
        // Buffered jump: pressed slightly before landing.
        if (this.time - p.jumpBufferedAt <= PHYSICS.JUMP_BUFFER) {
          p.jumpBufferedAt = -10;
          this.doJump(false);
        }
      }
    } else if (p.grounded) {
      // Ran off an edge: coyote timer already stamped via lastGroundedAt.
      p.grounded = false;
      p.lastGroundedAt = this.time;
    }
  }

  /** Platform surface height under world x at the player's z (= 0), or null over a gap. */
  private groundHeightAt(x: number): number | null {
    for (const seg of this.segments) {
      const nearEdge = seg.startZ + seg.length;
      if (seg.startZ <= 0 && nearEdge >= 0) {
        const localZ = -seg.startZ; // 0..length, distance from far edge
        if (localZ > seg.platformLen) return null; // in the gap part
        // Which lane strip is under the player? Small edge forgiveness.
        for (let l = 0; l < LANE_COUNT; l++) {
          if (!seg.lanes[l]) continue;
          if (Math.abs(x - LANES[l]) <= LANE_WIDTH / 2 + 0.18) return seg.raised;
        }
        return null;
      }
    }
    return null;
  }

  private checkObstacles() {
    const p = this.player;
    const px = p.x;
    const feet = p.y + 0.06; // slight forgiveness at the feet
    const head = p.y + PLAYER.HEIGHT - 0.05;
    for (const seg of this.segments) {
      // Only segments overlapping the player's z matter.
      if (seg.startZ > 2 || seg.startZ + seg.length < -2) continue;
      for (const o of seg.obstacles) {
        const oz = seg.startZ + o.z;
        if (Math.abs(oz) > o.d / 2 + PLAYER.RADIUS) continue;
        if (Math.abs(o.x - px) > o.w / 2 + PLAYER.RADIUS - 0.06) continue;
        const bottom = o.y + 0.05;
        const top = o.y + o.h - 0.05;
        if (feet < top && head > bottom) {
          this.kill("hit");
          return;
        }
      }
    }
  }

  private checkCoins() {
    const p = this.player;
    const cy = p.y + 0.55; // player's chest height
    for (const seg of this.segments) {
      if (seg.startZ > 2 || seg.startZ + seg.length < -2) continue;
      for (const c of seg.coins) {
        if (c.taken) continue;
        const cz = seg.startZ + c.z;
        if (Math.abs(cz) > 0.75) continue;
        if (Math.abs(LANES[c.lane] - p.x) > 0.85) continue;
        if (Math.abs(c.y - cy) > 1.0) continue;
        c.taken = true;
        c.takenAt = this.time;
        this.coinsCollected += 1;
        this.events.onCoin(LANES[c.lane], c.y, cz);
      }
    }
  }

  private kill(reason: "fall" | "hit") {
    if (this.player.dead) return;
    this.player.dead = true;
    this.player.deathReason = reason;
    this.events.onGameOver(reason);
  }

  // ---------- World generation ----------
  private recycleAndGenerate() {
    let changed = false;
    while (
      this.segments.length &&
      this.segments[0].startZ > WORLD.CLEANUP_BEHIND
    ) {
      // Segments are kept sorted: index 0 is the one furthest behind.
      this.segments.shift();
      changed = true;
    }
    if (this.fillAhead()) changed = true;
    if (changed) this.segmentsVersion++;
    // Keep array sorted with furthest-behind first (largest startZ first).
    this.segments.sort((a, b) => b.startZ - a.startZ);
  }

  private frontierZ(): number {
    let min = Infinity;
    for (const s of this.segments) min = Math.min(min, s.startZ);
    return min === Infinity ? 6 : min;
  }

  private fillAhead(): boolean {
    let changed = false;
    while (this.frontierZ() > -WORLD.GEN_AHEAD) {
      const seg = this.generateSegment(this.frontierZ() - SEGMENT.LENGTH);
      this.segments.push(seg);
      changed = true;
    }
    return changed;
  }

  private makePlainSegment(startZ: number): Segment {
    return {
      id: nextSegmentId++,
      startZ,
      length: SEGMENT.LENGTH,
      platformLen: SEGMENT.LENGTH,
      lanes: [true, true, true],
      raised: 0,
      obstacles: [],
      coins: [],
    };
  }

  private generateSegment(startZ: number): Segment {
    const d = this.distance + -startZ; // distance at which the player reaches it
    const diff = Math.min(1, d / DIFFICULTY.FULL_AT);
    const seg = this.makePlainSegment(startZ);

    type Kind = "plain" | "low" | "tall" | "gap" | "narrow" | "mover";
    let kind: Kind = "plain";

    if (d > DIFFICULTY.FIRST_OBSTACLE && !this.lastPatternHard) {
      const weights: Array<[Kind, number]> = [
        ["plain", 0.9 - diff * 0.45],
        ["low", 0.6 + diff * 0.2],
        ["tall", 0.5 + diff * 0.3],
        ["gap", d > DIFFICULTY.FIRST_GAP ? 0.35 + diff * 0.35 : 0],
        ["narrow", d > DIFFICULTY.FIRST_NARROW ? 0.25 + diff * 0.3 : 0],
        ["mover", d > DIFFICULTY.FIRST_MOVER ? 0.2 + diff * 0.35 : 0],
      ];
      kind = pickWeighted(weights);
    } else if (this.lastPatternHard) {
      kind = Math.random() < 0.35 && d > DIFFICULTY.FIRST_OBSTACLE ? "low" : "plain";
    }

    // Occasional raised platforms (never right after a gap, so landings stay fair).
    if (kind === "plain" && !this.lastPatternHard && Math.random() < 0.16) {
      seg.raised = 0.6;
    }
    this.lastRaised = seg.raised;

    const surface = seg.raised;
    const midZ = SEGMENT.LENGTH * 0.55; // obstacles sit past the segment's start

    switch (kind) {
      case "plain": {
        if (Math.random() < 0.6) this.addCoinLine(seg, randLane(), surface);
        break;
      }
      case "low": {
        // Full-width low bar: jump over it.
        seg.obstacles.push({
          kind: "low", z: midZ, x: 0, y: surface,
          w: SEGMENT.WIDTH - 0.4, h: 0.85, d: 0.7,
        });
        this.addCoinArc(seg, randLane(), midZ, surface);
        break;
      }
      case "tall": {
        // Block 1–2 lanes; always leave at least one lane open.
        const blockedCount = diff > 0.45 && Math.random() < 0.5 ? 2 : 1;
        const open = randLane();
        const lanes = [0, 1, 2].filter((l) => l !== open);
        shuffle(lanes);
        for (let i = 0; i < blockedCount; i++) {
          seg.obstacles.push({
            kind: "tall", z: midZ, x: LANES[lanes[i]], y: surface,
            w: LANE_WIDTH - 0.5, h: 2.4, d: 0.9,
          });
        }
        this.addCoinLine(seg, open, surface);
        break;
      }
      case "gap": {
        const gapSize = Math.min(
          DIFFICULTY.MAX_GAP,
          2.6 + diff * 2.2 + Math.random() * 0.6
        );
        seg.platformLen = SEGMENT.LENGTH - gapSize;
        this.addCoinArc(seg, 1, seg.platformLen + gapSize / 2, surface, true);
        break;
      }
      case "narrow": {
        // Remove 1–2 lane strips; the remaining strip(s) carry coins as a guide.
        const keep = randLane();
        const removeTwo = diff > 0.55 && Math.random() < 0.5;
        for (let l = 0; l < LANE_COUNT; l++) {
          seg.lanes[l] = l === keep || (!removeTwo && l === (keep + 1) % 3);
        }
        this.addCoinLine(seg, keep, surface);
        break;
      }
      case "mover": {
        // Low sweeping bar: jump it or time your run. Always jumpable.
        seg.obstacles.push({
          kind: "mover", z: midZ, x: 0, y: surface,
          w: LANE_WIDTH * 1.35, h: 0.85, d: 0.7,
          moveRange: LANE_WIDTH, moveSpeed: 1.6 + diff * 1.2,
          movePhase: Math.random() * Math.PI * 2,
        });
        break;
      }
    }

    this.lastPatternHard = kind === "gap" || kind === "narrow" || kind === "mover";
    return seg;
  }

  private addCoinLine(seg: Segment, lane: number, surface: number) {
    if (!seg.lanes[lane]) return;
    const count = 4 + Math.floor(Math.random() * 3);
    const spacing = 1.4;
    const startLocal = 2.5;
    for (let i = 0; i < count; i++) {
      const z = startLocal + i * spacing;
      if (z > seg.platformLen - 1) break;
      seg.coins.push({ lane, z, y: surface + 0.7, taken: false, takenAt: 0 });
    }
  }

  /** Arc of coins over a low bar or a gap — doubles as a path hint. */
  private addCoinArc(
    seg: Segment,
    lane: number,
    centerLocalZ: number,
    surface: number,
    overGap = false
  ) {
    const count = 5;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1); // 0..1
      const z = centerLocalZ + (t - 0.5) * 5.5;
      const arc = Math.sin(t * Math.PI) * (overGap ? 1.9 : 1.6);
      seg.coins.push({
        lane, z, y: surface + 0.7 + arc, taken: false, takenAt: 0,
      });
    }
  }
}

// ---------- small helpers ----------
function randLane(): number {
  return Math.floor(Math.random() * LANE_COUNT);
}
function shuffle<T>(arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
function pickWeighted<T>(pairs: Array<[T, number]>): T {
  let total = 0;
  for (const [, w] of pairs) total += Math.max(0, w);
  let r = Math.random() * total;
  for (const [v, w] of pairs) {
    r -= Math.max(0, w);
    if (r <= 0) return v;
  }
  return pairs[0][0];
}
