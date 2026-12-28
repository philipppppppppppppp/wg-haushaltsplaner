/*
 * Herausfordern mit einem Minispiel: Startlage holen, spielen, Ergebnis bis zum Abschicken halten.
 */
import { useState } from 'react';
import { startDuelRun } from '../../api/duels';
import type { DuelRun } from '../../api/types';
import { sendDuel, UNREADABLE_MESSAGE } from './DuelDialogFrame';
import { clearGame, loadGame, runKey } from './games/storage';
import type { MiniGameEntry } from './games/registry';

export interface Result {
  points: number;
  /** Fehlt, wenn der Server das Ergebnis schon kennt: Dann wird ohne Protokoll abgeschickt. */
  log?: string;
}

export interface Round {
  runId: number;
  seed: number;
  result: Result | null;
}

function known({ runId, score }: DuelRun): Result | null {
  if (typeof score === 'number') return { points: score };
  const saved = loadGame(runKey(runId));
  return saved?.done ? { points: saved.score, log: saved.log } : null;
}

const standingMessage = (points: number) =>
  `Diese Startlage war schon abgeschickt. Dein Ergebnis von ${points} ${
    points === 1 ? 'Punkt' : 'Punkten'
  } gilt noch.`;

export function useChallengeRun() {
  const [round, setRound] = useState<Round | null>(null);
  return {
    round,
    async start(game: MiniGameEntry) {
      const run = await sendDuel(() => startDuelRun(game.id));
      setRound({ runId: run.runId, seed: run.seed, result: known(run) });
    },
    finish(log: string, points: number) {
      setRound((old) => old && { ...old, result: { points, log } });
    },
    /**
     * Der Server hat das Protokoll abgewiesen: gespeicherte Partie verwerfen und die Startlage
     * neu holen. Steht ihr Ergebnis schon fest, gilt es; sonst wird neu gespielt. Liefert die
     * Meldung dazu.
     */
    async reload(game: MiniGameEntry, runId: number): Promise<string> {
      clearGame(runKey(runId));
      let result: Result | null = null;
      try {
        const run = await sendDuel(() => startDuelRun(game.id));
        result = known(run);
        if (result) setRound({ runId: run.runId, seed: run.seed, result });
      } finally {
        // Ohne Ergebnis zurück zur Auswahl: „Spielen“ öffnet die Partie neu.
        if (!result) setRound(null);
      }
      return result ? standingMessage(result.points) : UNREADABLE_MESSAGE;
    },
    /** Abgeschickt: Die gespeicherte Partie ist erledigt. */
    clear(runId: number) {
      clearGame(runKey(runId));
    },
  };
}
