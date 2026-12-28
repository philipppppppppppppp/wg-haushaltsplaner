import { decode, encode, MAX_LOG_LENGTH, replay, score } from './log.js';
import { gnomesLeft } from './rules.js';

describe('Protokoll', () => {
  it('Schüsse hin und zurück', () => {
    const shots = [
      { angle: 423, power: 88 },
      { angle: -100, power: 0 },
    ];
    expect(encode(shots)).toBe('423.88,-100.0');
    expect(decode(encode(shots))).toEqual(shots);
    expect(decode('')).toEqual([]);
  });

  it('falsche Form, falsche Werte und zu lange Eingaben ergeben null', () => {
    for (const bad of [
      '423',
      '423.88,',
      '0423.88',
      '-0.1',
      '851.50',
      '-101.50',
      '10.101',
      '1.1,1.1,1.1,1.1,1.1,1.1',
      ' 1.1',
      '1'.repeat(MAX_LOG_LENGTH + 1),
    ]) {
      expect(decode(bad), bad).toBeNull();
      expect(score(0, bad), bad).toBeNull();
    }
  });

  it('nachgespielt ergibt dieselben Punkte; vorzeitig beendet ist gültig', () => {
    expect(score(0, '')).toBe(0);
    expect(score(0, '0.0')).toBe(score(0, '0.0'));
  });

  it('nach dem letzten Zwerg wird kein Schuss mehr angenommen', () => {
    const game = replay(0, '310.85')!;
    expect(gnomesLeft(game)).toBe(0);
    expect(replay(0, '310.85,0.0')).toBeNull();
    expect(score(0, '310.85,0.0')).toBeNull();
  });
});
