/*
 * Herausfordern mit einem Minispiel: Startlage holen, spielen, Ergebnis bis zum Abschicken halten.
 */
import { useState } from 'react';
import { startDuelRun } from '../../api/duels';
import type { DuelRun } from '../../api/types';
import { sendDuel } from './DuelDialogFrame';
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
    /** Abgeschickt: Die gespeicherte Partie ist erledigt. */
    clear(runId: number) {
      clearGame(runKey(runId));
    },
  };
}
