import { describe, expect, it } from 'vitest';
import type { FinishedDuel } from '../../api/types';
import { outcome } from './outcome';

const me = { id: 1, name: 'Alva' };
const other = { id: 2, name: 'Ben' };

const duel = (mine: number, theirs: number) =>
  ({
    challenger: me,
    opponent: other,
    result: {
      winner: mine > theirs ? me : other,
      transferredTask: { id: 1, title: 'Bad putzen' },
      scores: { challenger: mine, opponent: theirs },
      challengerWins: 0,
      opponentWins: 0,
    },
  }) as unknown as FinishedDuel;

describe('Ergebnis eines Punkteduells', () => {
  it.each([
    [900, 1000, 'Knapp verloren'],
    [899, 1000, 'Verloren'],
    [0, 2000, 'Verloren'],
    [2000, 0, 'Gewonnen'],
  ])('%i gegen %i: %s', (mine, theirs, title) => {
    expect(outcome(duel(mine, theirs), me.id).title).toBe(title);
  });
});
