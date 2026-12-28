/* Welcher Duell-Dialog offen ist. */
import type { FinishedDuel, Id, UnresolvedDuel } from '../../api/types';
import type { GameEntry, MiniGameEntry } from './games/registry';

export type OpenDialog =
  | { kind: 'game'; game: GameEntry }
  | { kind: 'practice'; game: MiniGameEntry }
  | { kind: 'challenge'; taskId?: Id; gameId?: string }
  | { kind: 'play'; duel: UnresolvedDuel }
  | { kind: 'result'; duel: FinishedDuel };
