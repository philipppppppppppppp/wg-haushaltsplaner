/* Textfassung eines beendeten Duells, aus der Sicht der angemeldeten Person (AK-F3-3b). */
import type { FinishedDuel, Id, PersonRef } from '../../api/types';

export const nameFor = (person: PersonRef, userId: Id) =>
  person.id === userId ? 'Du' : person.name;

const versus = (a: number, b: number) => `${Math.max(a, b)}:${Math.min(a, b)}`;

/** „2:1“ (Runden) oder „126:36 Punkte“ (Minispiel), die höhere Zahl zuerst. */
export function score({ result }: FinishedDuel): string {
  const { scores, challengerWins, opponentWins } = result;
  if (scores) return `${versus(scores.challenger, scores.opponent)} Punkte`;
  return versus(challengerWins, opponentWins);
}

/** „Du gewinnst 2:1“, „Ben gewinnt 1:0“, „Unentschieden 1:1“ */
export function summary(duel: FinishedDuel, userId: Id): string {
  const { winner } = duel.result;
  if (!winner) return `Unentschieden ${score(duel)}`;
  return `${winner.id === userId ? 'Du gewinnst' : `${winner.name} gewinnt`} ${score(duel)}`;
}

export function outcome(duel: FinishedDuel, userId: Id): { title: string; text: string } {
  const { winner, transferredTask, scores } = duel.result;
  // Punktstände stehen im Ergebnis schon groß da; der Satz sagt nur noch, was daraus folgt.
  const rounds = scores ? '' : `${score(duel)}. `;
  if (!winner || !transferredTask) {
    return { title: 'Unentschieden', text: `${rounds}Alles bleibt, wie es ist.` };
  }
  const loser = winner.id === duel.challenger.id ? duel.opponent : duel.challenger;
  let title = `${winner.name} gewinnt`;
  if (winner.id === userId) title = 'Gewonnen';
  if (loser.id === userId) title = 'Knapp verloren';
  const receiver = loser.id === userId ? 'dich' : loser.name;
  return {
    title,
    text: `${rounds}„${transferredTask.title}“ geht an ${receiver}.`,
  };
}
