/*
 * Protokoll: je Schuss „Winkel.Kraft“ (Zehntelgrad und 0 bis 100), mit Komma getrennt, höchstens
 * fünf. Ein Protokoll, das vor dem Ende aufhört, ist gültig: Jemand hat beendet.
 */
import { createGame, isShot, MAX_SHOTS, points, runShot, type Game, type Shot } from './rules.js';

const SHOT = '(?:0|-?[1-9][0-9]{0,2})\\.(?:0|[1-9][0-9]{0,2})';
const FORMAT = new RegExp(`^(?:${SHOT}(?:,${SHOT}){0,${MAX_SHOTS - 1}})?$`);
export const MAX_LOG_LENGTH = MAX_SHOTS * 9;

export const encode = (shots: readonly Shot[]) =>
  shots.map(({ angle, power }) => `${angle}.${power}`).join(',');

/** Liest die Schüsse. Falsche Form ergibt null; die Länge wird zuerst geprüft. */
export function decode(log: string): Shot[] | null {
  if (log.length > MAX_LOG_LENGTH || !FORMAT.test(log)) return null;
  if (log === '') return [];
  const shots = log.split(',').map((word) => {
    const [angle, power] = word.split('.').map(Number) as [number, number];
    return { angle, power };
  });
  return shots.every(isShot) ? shots : null;
}

/** Spielt ein Protokoll nach. Ein Schuss nach dem Ende ergibt null. */
export function replay(seed: number, log: string): Game | null {
  const shots = decode(log);
  if (!shots) return null;
  const game = createGame(seed);
  for (const shot of shots) if (!runShot(game, shot)) return null;
  return game;
}

export function score(seed: number, log: string): number | null {
  const game = replay(seed, log);
  return game ? points(game) : null;
}
