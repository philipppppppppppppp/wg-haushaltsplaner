/**
 * Was jemand zu einem Duell einreicht: bei Schere-Stein-Papier drei Züge, bei einem Minispiel das
 * Protokoll der Eingaben. Die Punkte rechnet immer der Server. Keine Meldung wiederholt die
 * Eingabe oder verrät etwas über die andere Seite (AK-F3-1d).
 */
import { GAMES, type GameId } from 'spiele';
import { AppError } from '../../lib/errors.js';
import { isMoves, type Move } from '../../domain/duelRules.js';
import { packMoves } from '../../domain/duelMoves.js';

export const MAX_LOG_LENGTH = 20_000;
const LOG_FORMAT = /^[!-~]*$/;

export const MOVES_MESSAGE = 'Wähle für alle 3 Runden Schere, Stein oder Papier.';
export const LOG_MESSAGE = 'Dieses Spielprotokoll passt nicht zum Spiel. Spiel bitte noch einmal.';
export const NO_MOVES_MESSAGE = 'Bei diesem Spiel schickst du das Spielprotokoll, keine Züge.';
export const NO_LOG_MESSAGE = 'Bei Schere, Stein, Papier schickst du Züge, kein Spielprotokoll.';

export const MISSING_LOG_MESSAGE =
  'Diese Startlage hast du noch nicht gespielt. Spiel sie und schick das Protokoll mit.';
export const PLAYED_MESSAGE =
  'Diese Startlage hast du schon gespielt. Dein Ergebnis steht fest, schick kein Protokoll mit.';

export type Entry = { moves: Move[] } | { log: string };

export const invalid = (field: string, message: string) =>
  new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', { [field]: message });

/** Die Spalten einer Seite in der Datenbank. */
export interface Stored {
  moves: string | null;
  log: string | null;
  score: number | null;
}

/** AK-F3-1b: genau drei gültige Züge. */
export function movesEntry(entry: Entry): Stored {
  if (!('moves' in entry)) throw invalid('log', NO_LOG_MESSAGE);
  if (!isMoves(entry.moves)) throw invalid('moves', MOVES_MESSAGE);
  return { moves: packMoves(entry.moves), log: null, score: null };
}

/** AK-F3-5a: Länge zuerst, dann Form, dann nachspielen. */
export function logEntry(entry: Entry, game: GameId, seed: number): Stored {
  if (!('log' in entry)) throw invalid('moves', NO_MOVES_MESSAGE);
  const { log } = entry;
  if (typeof log !== 'string' || log.length > MAX_LOG_LENGTH || !LOG_FORMAT.test(log)) {
    throw invalid('log', LOG_MESSAGE);
  }
  const score = GAMES[game].score(seed, log);
  if (score === null) throw invalid('log', LOG_MESSAGE);
  return { moves: null, log, score };
}
