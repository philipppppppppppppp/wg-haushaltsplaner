/*
 * Protokoll: „Schritte.s.c.s.c“ in Basis 36. Zuerst die Zahl der gespielten Schritte, dann je
 * Einsatz der Schritt und eine Zahl aus Handplatz und Feld in halben Fächern. Ein Protokoll, das
 * vor dem Ende aufhört, ist gültig: Jemand hat beendet.
 */
import { HALF, HEIGHT, WIDTH } from './feld.js';
import { place, points, step } from './rules.js';
import { createMatch, MAX_STEPS, type Input, type Match } from './state.js';

export const MAX_LOG_LENGTH = 20000;
export const MAX_INPUTS = 200;
const WORD = '(?:0|[1-9a-z][0-9a-z]{0,2})';
const FORMAT = new RegExp(`^${WORD}(?:\\.${WORD}\\.${WORD})*$`);
const COLUMNS = WIDTH / HALF + 1;
const ROWS = HEIGHT / HALF + 1;

export interface Recording {
  steps: number;
  inputs: readonly Input[];
}

/** Nimmt eine Aufzeichnung oder direkt die laufende Partie. */
export function encode(source: Recording | Match): string {
  const steps = 'steps' in source ? source.steps : source.step;
  const words = source.inputs.flatMap((i) => [i.step, i.slot + 3 * (i.x + COLUMNS * i.y)]);
  return [steps, ...words].map((value) => value.toString(36)).join('.');
}

function inputOf(at: number, code: number): Input | null {
  const cell = Math.floor(code / 3);
  if (cell >= COLUMNS * ROWS) return null;
  return { step: at, slot: code % 3, x: cell % COLUMNS, y: Math.floor(cell / COLUMNS) };
}

/**
 * Liest ein Protokoll; leer heißt wie bei den anderen Spielen: noch nichts gespielt. Falsche Form
 * ergibt null; die Länge wird zuerst geprüft.
 */
export function decode(log: string): Recording | null {
  if (log === '') return { steps: 0, inputs: [] };
  if (log.length > MAX_LOG_LENGTH || !FORMAT.test(log)) return null;
  const [steps, ...words] = log.split('.').map((word) => parseInt(word, 36)) as [number, ...number[]];
  if (steps > MAX_STEPS || words.length > 2 * MAX_INPUTS) return null;
  const inputs: Input[] = [];
  let last = 0;
  for (let i = 0; i < words.length; i += 2) {
    const input = inputOf(words[i] as number, words[i + 1] as number);
    if (!input || input.step < last || input.step > steps) return null;
    last = input.step;
    inputs.push(input);
  }
  return { steps, inputs };
}

/** Rechnet bis zum Schritt; false, wenn die Partie vorher endet. */
function runTo(match: Match, target: number): boolean {
  while (match.step < target && !match.end) step(match);
  return match.step === target;
}

/** Spielt ein Protokoll nach. Unmögliche Eingaben ergeben null. */
export function replay(seed: number, log: string): Match | null {
  const recording = decode(log);
  if (!recording) return null;
  const match = createMatch(seed);
  for (const { step: at, slot, x, y } of recording.inputs) {
    if (!runTo(match, at) || !place(match, slot, x * HALF, y * HALF)) return null;
  }
  return runTo(match, recording.steps) ? match : null;
}

export function score(seed: number, log: string): number | null {
  const match = replay(seed, log);
  return match ? points(match) : null;
}
