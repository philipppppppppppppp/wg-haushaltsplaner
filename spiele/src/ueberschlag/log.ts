/*
 * Protokoll: „Schritte.a.b.c“ in Basis 36. Zuerst die Zahl der gefahrenen Schritte, dann die
 * Tastenwechsel als Abstände (der erste vom Start an, Halten beginnt losgelassen). Ein Protokoll,
 * das vor dem Ende aufhört, ist gültig: Jemand hat beendet.
 */
import { createRide, MAX_STEPS, MAX_TOGGLES, step, type Ride } from './rules.js';

export const MAX_LOG_LENGTH = 20000;
const WORD = '(?:0|[1-9a-z][0-9a-z]{0,2})';
const FORMAT = new RegExp(`^${WORD}(?:\\.${WORD})*$`);

export interface Recording {
  steps: number;
  /** Schritte, in denen Halten wechselt, aufsteigend. */
  toggles: readonly number[];
}

export function encode({ steps, toggles }: Recording): string {
  const gaps = toggles.map((at, i) => at - (toggles[i - 1] ?? 0));
  return [steps, ...gaps].map((value) => value.toString(36)).join('.');
}

/**
 * Liest ein Protokoll; leer heißt wie bei den anderen Spielen: noch nichts gefahren. Falsche Form
 * ergibt null; die Länge wird zuerst geprüft.
 */
export function decode(log: string): Recording | null {
  if (log === '') return { steps: 0, toggles: [] };
  if (log.length > MAX_LOG_LENGTH || !FORMAT.test(log)) return null;
  const [steps, ...gaps] = log.split('.').map((word) => parseInt(word, 36)) as [number, ...number[]];
  if (steps > MAX_STEPS || gaps.length > MAX_TOGGLES) return null;
  const toggles: number[] = [];
  let at = 0;
  for (const [i, gap] of gaps.entries()) {
    at += gap;
    if ((i > 0 && gap === 0) || at >= steps) return null;
    toggles.push(at);
  }
  return { steps, toggles };
}

/** Spielt eine Aufzeichnung auf einer frischen Fahrt ab. Schritte nach dem Ende ergeben null. */
export function play(ride: Ride, { steps, toggles }: Recording): Ride | null {
  let next = 0;
  let hold = false;
  for (let i = 0; i < steps; i += 1) {
    if (ride.end) return null;
    if (toggles[next] === i) {
      hold = !hold;
      next += 1;
    }
    step(ride, hold);
  }
  return ride;
}

export function replay(seed: number, log: string): Ride | null {
  const recording = decode(log);
  return recording ? play(createRide(seed), recording) : null;
}

export function score(seed: number, log: string): number | null {
  return replay(seed, log)?.score ?? null;
}
