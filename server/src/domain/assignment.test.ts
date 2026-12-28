import { distribute, leastLoaded, nextInRotation, upcomingAfter } from './assignment.js';
import { awayChecker } from './presence.js';

const DAY = '2027-01-02';
const nobody = awayChecker([]);
const awayOn = (...ids: number[]) =>
  awayChecker(ids.map((userId) => ({ userId, from: DAY, to: DAY })));
const counts = (values: Record<number, number>) => (id: number) => values[id] ?? 0;

describe('R1 Rotation', () => {
  it('geht im Kreis in Mitgliederreihenfolge weiter', () => {
    expect(nextInRotation([1, 2, 3], 1, DAY, nobody)).toBe(2);
    expect(nextInRotation([1, 2, 3], 3, DAY, nobody)).toBe(1);
  });

  it('überspringt Abwesende', () => {
    expect(nextInRotation([1, 2, 3], 1, DAY, awayOn(2))).toBe(3);
  });

  it('bleibt bei der bisherigen Person, wenn alle anderen weg sind', () => {
    expect(nextInRotation([1, 2, 3], 1, DAY, awayOn(2, 3))).toBe(1);
  });

  it('nimmt die regulär nächste Person, wenn alle weg sind', () => {
    expect(nextInRotation([1, 2, 3], 1, DAY, awayOn(1, 2, 3))).toBe(2);
  });

  it('funktioniert mit einer Person', () => {
    expect(nextInRotation([1], 1, DAY, nobody)).toBe(1);
    expect(upcomingAfter([1], 1)).toEqual([]);
  });

  it('nennt bis zu drei folgende Personen ohne die bisherige', () => {
    expect(upcomingAfter([1, 2, 3, 4, 5], 4)).toEqual([5, 1, 2]);
    expect(upcomingAfter([1, 2], 2)).toEqual([1]);
  });
});

describe('R2 und R3 Zuteilung', () => {
  it('wählt, wer am wenigsten hat, bei Gleichstand die frühere Person', () => {
    expect(leastLoaded([1, 2, 3], counts({ 1: 2, 2: 1, 3: 1 }), DAY, nobody)).toBe(2);
  });

  it('nimmt nur Anwesende, außer niemand ist da', () => {
    expect(leastLoaded([1, 2], counts({ 1: 5 }), DAY, awayOn(2))).toBe(1);
    expect(leastLoaded([1, 2], counts({ 1: 5 }), DAY, awayOn(1, 2))).toBe(2);
    expect(leastLoaded([], counts({}), DAY, nobody)).toBeUndefined();
  });

  it('zählt nach jeder Zuteilung neu, pausierte zählen nicht', () => {
    const tasks = [
      { id: 10, dueDate: DAY, paused: false },
      { id: 11, dueDate: DAY, paused: true },
      { id: 12, dueDate: DAY, paused: false },
      { id: 13, dueDate: DAY, paused: false },
    ];
    const result = distribute(tasks, [1, 2], new Map(), nobody, DAY);
    expect([...result.values()]).toEqual([1, 2, 2, 1]);
    expect(distribute(tasks, [], new Map(), nobody, DAY).size).toBe(0);
  });

  it('AK-F7-2c: bei Überfälligem zählt, wer heute da ist, sonst die Fälligkeit', () => {
    const today = '2027-01-10';
    const away = awayChecker([{ userId: 1, from: today, to: today }]);
    const tasks = [
      { id: 10, dueDate: DAY, paused: false },
      { id: 11, dueDate: today, paused: false },
      { id: 12, dueDate: '2027-01-11', paused: false },
    ];
    const result = distribute(tasks, [1, 2], new Map([[2, 9]]), away, today);
    expect([...result.values()]).toEqual([2, 2, 1]);
  });
});
