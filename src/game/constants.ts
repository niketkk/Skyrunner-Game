/** All gameplay tuning values live here. Tweak these to change game feel. */

export const LANES = [-2.2, 0, 2.2] as const;
export const LANE_COUNT = 3;
export const LANE_WIDTH = 2.2;

export const SEGMENT = {
  LENGTH: 12, // world units per segment along z
  WIDTH: LANE_WIDTH * LANE_COUNT, // total platform width
  THICKNESS: 0.7,
};

export const PLAYER = {
  RADIUS: 0.34, // half-width used for collision
  HEIGHT: 1.05, // collision height (feet -> head)
  START_Y: 0,
};

export const PHYSICS = {
  GRAVITY: -36,
  JUMP_VELOCITY: 13,
  MAX_JUMPS: 2, // double jump enabled: makes recovering from mistakes fun
  COYOTE_TIME: 0.12, // seconds of grace after running off an edge
  JUMP_BUFFER: 0.15, // seconds a jump press is remembered before landing
  LANE_LERP: 13, // horizontal lane-change responsiveness
  STEP_UP: 0.75, // max height the player auto-steps onto (raised platforms)
  MAX_DT: 0.05, // clamp frame delta to avoid tunneling on lag spikes
};

export const SPEED = {
  START: 9.5,
  MAX: 25,
  RAMP: 0.014, // speed = START + distance * RAMP (capped at MAX)
};

export const WORLD = {
  GEN_AHEAD: 160, // keep this many units of track generated in front
  CLEANUP_BEHIND: 18, // recycle segments once this far behind the player
  DEATH_Y: -8, // falling below this ends the run
};

/** Distance gates: obstacle types unlock gradually so the start stays easy. */
export const DIFFICULTY = {
  FIRST_OBSTACLE: 70, // ~7s of pure running + coins
  FIRST_GAP: 170,
  FIRST_NARROW: 280,
  FIRST_MOVER: 460,
  FULL_AT: 950, // distance at which difficulty weighting maxes out
  MAX_GAP: 4.6, // always comfortably jumpable at min speed
};

export const SCORE = {
  PER_METER: 1,
  PER_COIN: 25,
  LEVEL_EVERY: 220, // meters per "level" shown in the HUD
};

export const COLORS = {
  skyTop: "#241a5e",
  skyBottom: "#5f8cff",
  platformTop: "#4dd6c0",
  platformSide: "#2b3a8f",
  platformRaised: "#63e0a5",
  player: "#ffd166",
  playerAccent: "#ff8fa3",
  coin: "#ffe14d",
  obstacleLow: "#ff5d73",
  obstacleTall: "#b06bff",
  obstacleMover: "#ff9f43",
  cloud: "#ffffff",
};
