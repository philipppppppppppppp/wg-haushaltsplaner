import { addDays, dayOf, today } from './clock.js';

describe('Datum und Zeit (Europe/Berlin)', () => {
  it('nimmt den Berliner Kalendertag, nicht den UTC-Tag', () => {
    expect(dayOf(new Date('2026-12-31T22:59:59Z'))).toBe('2026-12-31');
    expect(dayOf(new Date('2026-12-31T23:00:00Z'))).toBe('2027-01-01');
    // Sommerzeit: schon um 22 Uhr UTC ist in Berlin der nächste Tag.
    expect(dayOf(new Date('2026-06-30T22:00:00Z'))).toBe('2026-07-01');
  });

  it('liest „heute“ aus der injizierten Uhr', () => {
    expect(today({ now: () => new Date('2026-03-01T00:00:00Z') })).toBe('2026-03-01');
  });

  it('bleibt über beide Zeitumstellungen beim nächsten Tag', () => {
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28');
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29');
    expect(addDays('2026-10-24', 7)).toBe('2026-10-31');
    expect(dayOf(new Date('2027-03-28T00:59:59Z'))).toBe('2027-03-28');
    expect(dayOf(new Date('2026-10-24T22:30:00Z'))).toBe('2026-10-25');
  });

  it('rechnet über Monats- und Jahresenden und Schalttage', () => {
    expect(addDays('2027-01-31', 1)).toBe('2027-02-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-26', 30)).toBe('2027-01-25');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  });
});
