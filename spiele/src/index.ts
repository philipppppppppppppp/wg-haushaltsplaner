/**
 * Die Minispiele, die Server und Client gemeinsam rechnen. Ein neues Spiel ist ein Ordner
 * unter src/ und eine Zeile in SCORERS (dazu sein Name im Enum des API-Vertrags).
 */
import { score as endspiel } from './endspiel/index.js';
import { score as fallobst } from './fallobst/index.js';
import { score as setzkasten } from './setzkasten/index.js';
import { score as troedelschlacht } from './troedelschlacht/index.js';
import { score as ueberschlag } from './ueberschlag/index.js';

const SCORERS = { setzkasten, endspiel, fallobst, ueberschlag, troedelschlacht };

export type GameId = keyof typeof SCORERS;

export interface MiniGame {
  id: GameId;
  /** Länge und Form prüfen, dann nachspielen. Unmögliche Eingaben ergeben null. */
  score(seed: number, log: string): number | null;
}

export const GAME_IDS = Object.keys(SCORERS) as [GameId, ...GameId[]];

export const GAMES = Object.fromEntries(
  GAME_IDS.map((id) => [id, { id, score: SCORERS[id] }]),
) as Record<GameId, MiniGame>;
