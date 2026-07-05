/**
 * Tiny Web Audio synth. No external assets, no autoplay:
 * the AudioContext is created lazily on the first user-triggered sound.
 */
import { useGameStore } from "./useGameStore";

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (useGameStore.getState().muted) return null;
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(
  type: OscillatorType,
  from: number,
  to: number,
  duration: number,
  gain = 0.12
) {
  const c = getCtx();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + duration);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export const sfx = {
  jump: () => blip("square", 320, 640, 0.14, 0.07),
  doubleJump: () => blip("square", 420, 900, 0.14, 0.07),
  coin: () => {
    blip("sine", 880, 1320, 0.09, 0.09);
    setTimeout(() => blip("sine", 1320, 1760, 0.1, 0.07), 60);
  },
  hit: () => blip("sawtooth", 300, 60, 0.4, 0.16),
  start: () => {
    blip("triangle", 440, 660, 0.12, 0.08);
    setTimeout(() => blip("triangle", 660, 880, 0.16, 0.08), 110);
  },
  land: () => blip("triangle", 200, 120, 0.08, 0.05),
};
