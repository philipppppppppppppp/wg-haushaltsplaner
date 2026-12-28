import type { CSSProperties } from 'react';

/** Breite bzw. Höhe eines Balkens: Wert geteilt durch den größten Wert. */
export function barValue(value: number, max: number): CSSProperties {
  const percent = max > 0 ? Math.round((value / max) * 1000) / 10 : 0;
  return { '--wg-value': `${percent}%` } as CSSProperties;
}
