import { atan2, cos, PI, sin } from './trig.js';

const TOLERANCE = 1e-6;

describe('deterministische Winkelfunktionen', () => {
  it('sin und cos weichen unter 1e-6 von Math ab, auch weit weg von 0', () => {
    let worst = 0;
    for (let x = -1000; x <= 1000; x += 0.0137) {
      worst = Math.max(worst, Math.abs(sin(x) - Math.sin(x)), Math.abs(cos(x) - Math.cos(x)));
    }
    expect(worst).toBeLessThan(TOLERANCE);
    expect(PI).toBe(Math.PI);
  });

  it('atan2 in allen vier Quadranten und auf den Achsen', () => {
    let worst = 0;
    for (let y = -20; y <= 20; y += 0.25) {
      for (let x = -20; x <= 20; x += 0.25) {
        if (x === 0 && y === 0) continue;
        worst = Math.max(worst, Math.abs(atan2(y, x) - Math.atan2(y, x)));
      }
    }
    expect(worst).toBeLessThan(TOLERANCE);
    expect(atan2(0, 0)).toBe(0);
    expect(atan2(0, -1)).toBe(PI);
  });
});
