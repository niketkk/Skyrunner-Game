import { create } from "zustand";

export type GamePhase = "start" | "playing" | "paused" | "gameover";

/** localStorage helpers that never throw (private mode / blocked storage). */
function loadBest(): number {
  try {
    const raw = window.localStorage.getItem("skybound-best");
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}
function saveBest(score: number) {
  try {
    window.localStorage.setItem("skybound-best", String(score));
  } catch {
    /* storage unavailable: best score just won't persist */
  }
}
function loadMuted(): boolean {
  try {
    return window.localStorage.getItem("skybound-muted") === "1";
  } catch {
    return false;
  }
}

interface GameStore {
  phase: GamePhase;
  runId: number; // incremented on restart; remounts the whole game scene
  score: number;
  coins: number;
  level: number;
  best: number;
  isNewBest: boolean;
  muted: boolean;
  reducedMotion: boolean;

  start: () => void;
  pause: () => void;
  resume: () => void;
  togglePause: () => void;
  gameOver: (finalScore: number, coins: number) => void;
  restart: () => void;
  setHud: (score: number, coins: number, level: number) => void;
  toggleMute: () => void;
  toggleReducedMotion: () => void;
}

const prefersReduced =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export const useGameStore = create<GameStore>((set, get) => ({
  phase: "start",
  runId: 0,
  score: 0,
  coins: 0,
  level: 1,
  best: loadBest(),
  isNewBest: false,
  muted: loadMuted(),
  reducedMotion: !!prefersReduced,

  start: () =>
    set((s) => ({
      phase: "playing",
      runId: s.runId + 1,
      score: 0,
      coins: 0,
      level: 1,
      isNewBest: false,
    })),

  pause: () => {
    if (get().phase === "playing") set({ phase: "paused" });
  },
  resume: () => {
    if (get().phase === "paused") set({ phase: "playing" });
  },
  togglePause: () => {
    const p = get().phase;
    if (p === "playing") set({ phase: "paused" });
    else if (p === "paused") set({ phase: "playing" });
  },

  gameOver: (finalScore, coins) => {
    const best = get().best;
    const isNewBest = finalScore > best;
    if (isNewBest) saveBest(finalScore);
    set({
      phase: "gameover",
      score: finalScore,
      coins,
      best: Math.max(best, finalScore),
      isNewBest,
    });
  },

  restart: () =>
    set((s) => ({
      phase: "playing",
      runId: s.runId + 1,
      score: 0,
      coins: 0,
      level: 1,
      isNewBest: false,
    })),

  setHud: (score, coins, level) => set({ score, coins, level }),

  toggleMute: () => {
    const muted = !get().muted;
    try {
      window.localStorage.setItem("skybound-muted", muted ? "1" : "0");
    } catch {
      /* ignore */
    }
    set({ muted });
  },

  toggleReducedMotion: () => set((s) => ({ reducedMotion: !s.reducedMotion })),
}));
