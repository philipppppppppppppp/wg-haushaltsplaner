/**
 * sin, cos und atan2 als Polynome. Math.sin und Verwandte dürfen je Browser verschieden runden,
 * + - * / und Math.sqrt nicht: So rechnet der Server ein Spiel genau wie das Handy nach.
 * Fehler unter 1e-6 (siehe trig.test.ts).
 */
export const PI = 3.141592653589793;
const TAU = 2 * PI;
const HALF_PI = PI / 2;
const SIXTH_PI = PI / 6;
const SQRT3 = 1.7320508075688772;
/** tan(15°): bis hierher konvergiert die Reihe für atan schnell genug. */
const TAN_PI_12 = 0.2679491924311228;

/** Taylor-Reihe um 0, gültig für -π/2 bis π/2. */
function sinSeries(x: number): number {
  const s = x * x;
  return (
    x *
    (1 -
      (s / 6) *
        (1 -
          (s / 20) *
            (1 - (s / 42) * (1 - (s / 72) * (1 - (s / 110) * (1 - s / 156))))))
  );
}

export function sin(x: number): number {
  // Auf -π bis π bringen, dann an ±π/2 spiegeln.
  let r = x - TAU * Math.floor(x / TAU + 0.5);
  if (r > HALF_PI) r = PI - r;
  else if (r < -HALF_PI) r = -PI - r;
  return sinSeries(r);
}

export function cos(x: number): number {
  return sin(x + HALF_PI);
}

/** atan für 0 bis 1. */
function atanUnit(t: number): number {
  const shifted = t > TAN_PI_12;
  const u = shifted ? (t * SQRT3 - 1) / (SQRT3 + t) : t;
  const s = u * u;
  const series = u * (1 - s * (1 / 3 - s * (1 / 5 - s * (1 / 7 - s * (1 / 9 - s / 11)))));
  return shifted ? SIXTH_PI + series : series;
}

/** Winkel des Punkts (x, y) von -π bis π. Der Ursprung ergibt 0. */
export function atan2(y: number, x: number): number {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (ax === 0 && ay === 0) return 0;
  let angle = ay > ax ? HALF_PI - atanUnit(ax / ay) : atanUnit(ay / ax);
  if (x < 0) angle = PI - angle;
  return y < 0 ? -angle : angle;
}
