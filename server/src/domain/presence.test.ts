import { awayChecker, canReceive } from './presence.js';

const TODAY = '2026-12-26';
const away = (from: string, to: string) => awayChecker([{ userId: 1, from, to }]);

describe('Anwesenheit', () => {
  it('AK-F7-2d: Grenztage zählen, Überlappungen wirken als Vereinigung', () => {
    const check = awayChecker([
      { userId: 1, from: '2026-12-01', to: '2026-12-05' },
      { userId: 1, from: '2026-12-04', to: '2026-12-08' },
    ]);
    expect(
      ['2026-11-30', '2026-12-01', '2026-12-08', '2026-12-09'].map((d) => check(1, d)),
    ).toEqual([false, true, true, false]);
    expect(check(2, '2026-12-04')).toBe(false);
  });

  it('R4: heute weg oder am Fälligkeitstag weg sperrt', () => {
    expect(canReceive(1, '2027-01-05', TODAY, away(TODAY, TODAY))).toBe(false);
    expect(canReceive(1, '2027-01-05', TODAY, away('2027-01-05', '2027-01-06'))).toBe(false);
    expect(canReceive(1, '2027-01-05', TODAY, away('2027-01-01', '2027-01-04'))).toBe(true);
  });

  it('R4: bei überfälligen Aufgaben zählt heute, nicht der alte Termin', () => {
    expect(canReceive(1, '2026-12-20', TODAY, away('2026-12-20', '2026-12-20'))).toBe(true);
  });
});
