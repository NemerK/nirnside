/**
 * The small sounds of Settings (owner, 28 December 2026: "maybe even a
 * tiny sound"). Made here, on this computer, with the browser's own
 * synthesizer: no file is shipped and none is fetched, and nothing is
 * anybody else's recording.
 *
 * Quiet by design: a short sine or triangle tone that is gone in a tenth
 * of a second, a small fraction of full volume, so it sits under a game's
 * own sound and never over it. Only Settings plays them, only in answer to
 * a key or a click (a browser allows no sound before one), and one switch
 * turns them off (`sounds` in `prefs/list.ts`).
 */

export type SettingsSound = "move" | "on" | "off" | "open" | "back" | "choose";

/** Each sound: its notes, one after the other. Frequencies in hertz, times in seconds. */
export const SOUNDS: Record<SettingsSound, { wave: OscillatorType; notes: readonly { hz: number; at: number; for: number }[]; gain: number }> = {
  // Moving through the list: one soft tick.
  move: { wave: "triangle", gain: 0.035, notes: [{ hz: 1320, at: 0, for: 0.035 }] },
  // A switch turned on: two notes up. Off: the same two, down.
  on: { wave: "sine", gain: 0.05, notes: [{ hz: 660, at: 0, for: 0.07 }, { hz: 990, at: 0.055, for: 0.11 }] },
  off: { wave: "sine", gain: 0.045, notes: [{ hz: 740, at: 0, for: 0.07 }, { hz: 494, at: 0.055, for: 0.11 }] },
  // One of several picked.
  choose: { wave: "sine", gain: 0.045, notes: [{ hz: 880, at: 0, for: 0.09 }] },
  // Settings opening, and going back.
  open: { wave: "sine", gain: 0.04, notes: [{ hz: 523, at: 0, for: 0.09 }, { hz: 784, at: 0.07, for: 0.16 }] },
  back: { wave: "sine", gain: 0.04, notes: [{ hz: 659, at: 0, for: 0.08 }, { hz: 440, at: 0.06, for: 0.14 }] },
};

/** The loudest any of them may be, of full volume: held by a test. */
export const LOUDEST = 0.06;

let enabled = true;
let context: AudioContext | null = null;
let lastMove = 0;

/** Turn every sound on or off (the player's `sounds` choice). */
export function setSettingsSounds(on: boolean) {
  enabled = on;
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    // A browser gives no sound to a page nobody has touched yet, and says so in its console: wait for the first key or click.
    const touched = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (!context && touched && !touched.hasBeenActive) return null;
    context ??= new Ctor();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** Play one. Says nothing and does nothing where sound is off or the browser has none to give. */
export function playSettingsSound(kind: SettingsSound, force = false) {
  if (!enabled && !force) return;
  const ctx = audio();
  if (!ctx) return;
  // Held-down arrow keys repeat fast: a tick for every one would be a buzz.
  if (kind === "move") {
    const now = performance.now();
    if (now - lastMove < 45) return;
    lastMove = now;
  }
  try {
    const sound = SOUNDS[kind];
    const t0 = ctx.currentTime + 0.005;
    for (const note of sound.notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = sound.wave;
      osc.frequency.setValueAtTime(note.hz, t0 + note.at);
      // A fast rise and a soft fall: no click at either end.
      gain.gain.setValueAtTime(0.0001, t0 + note.at);
      gain.gain.exponentialRampToValueAtTime(Math.min(sound.gain, LOUDEST), t0 + note.at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.at + note.for);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + note.at);
      osc.stop(t0 + note.at + note.for + 0.02);
    }
  } catch {
    // A sound that cannot play is not worth a word.
  }
}
