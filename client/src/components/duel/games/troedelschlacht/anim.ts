/*
 * Was nur das Auge sieht: Blickrichtung, Hoppeln, Stupser, Kugeln, Umkippen. Alles rechnet in
 * Spielzeit (Sekunden), steht also mit dem Spiel still.
 */
import type { Figure, Match } from 'spiele/troedelschlacht';
import type { Point } from './aim';

export const NUDGE = 0.18;
export const FLIGHT = 0.25;
export const RECOIL = 0.2;
export const SHAKE = 0.3;
export const TUMBLE = 0.45;
export const FADE = 0.9;

/** Erst ab so viel Grad über die Sektorgrenze hinaus wechselt das Bild. */
const HYSTERESIS = 12;
/** So viele Schritte (0,2 s) darf die Laufrichtung abweichen, ohne dass sich das Bild dreht. */
const STEADY = 4;

/** 0 = oben (zum Gegner), dann im Uhrzeigersinn. */
export function direction(faceX: number, faceY: number, previous?: number): number {
  const angle = ((Math.atan2(faceX, faceY) * 180) / Math.PI + 360) % 360;
  if (previous !== undefined) {
    const off = Math.abs(((angle - previous * 45 + 540) % 360) - 180);
    if (off <= 22.5 + HYSTERESIS) return previous;
  }
  return Math.round(angle / 45) % 8;
}

/** Wer zuschlägt, dreht sich sofort; beim Laufen erst, wenn die neue Richtung bleibt. */
function turn(figure: Figure, look: Look): void {
  const dir = direction(figure.faceX, figure.faceY, look.dir);
  look.turning = dir === look.dir ? 0 : look.turning + 1;
  if (figure.state !== 'walk' || look.turning > STEADY) [look.dir, look.turning] = [dir, 0];
}

export interface Bullet {
  from: Point;
  to: Point;
  at: number;
}

export interface Ghost {
  figure: Figure;
  dir: number;
  at: number;
  /** Die Mausefalle schnappt zu, statt zu kippen. */
  snapped: boolean;
}

export interface Look {
  dir: number;
  /** Schritte, die die Laufrichtung schon von `dir` abweicht. */
  turning: number;
  /** Stups Richtung Ziel oder Rückstoß davon weg. */
  strike: { at: number; dx: number; dy: number; back: boolean } | null;
}

export function createAnimations() {
  const looks = new Map<number, Look>();
  const shaking = new Map<number, number>();
  const before = new Map<number, Point>();
  let bullets: Bullet[] = [];
  let ghosts: Ghost[] = [];

  const look = (figure: Figure): Look => {
    let found = looks.get(figure.id);
    if (!found) {
      found = { dir: direction(figure.faceX, figure.faceY), turning: 0, strike: null };
      looks.set(figure.id, found);
    }
    return found;
  };

  function strike(match: Match, event: { type: string; from: number; to: number }, at: number) {
    const things = [...match.figures, ...match.clocks];
    const from = things.find((t) => t.id === event.from);
    const to = things.find((t) => t.id === event.to);
    if (!from || !to) return;
    if (event.type === 'shot') bullets.push({ from: { ...from }, to: { ...to }, at });
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    if (!('state' in from)) {
      shaking.set(from.id, at);
      return;
    }
    look(from).strike = {
      at,
      dx: (to.x - from.x) / length,
      dy: (to.y - from.y) / length,
      back: event.type === 'shot',
    };
  }

  return {
    /** Vor dem Schritt: wo alles stand, um dazwischen zu zeichnen. */
    remember(match: Match) {
      before.clear();
      for (const figure of match.figures) before.set(figure.id, { x: figure.x, y: figure.y });
    },
    /** `gone`: die Figuren, die es vor dem Schritt noch gab. */
    react(match: Match, gone: readonly Figure[], at: number) {
      for (const event of match.events) {
        if (event.type === 'hit' || event.type === 'shot') strike(match, event, at);
        if (event.type === 'fall' || event.type === 'snap') {
          const figure = gone.find((f) => f.id === event.id);
          if (figure) {
            ghosts.push({ figure, dir: look(figure).dir, at, snapped: event.type === 'snap' });
          }
        }
      }
      for (const figure of match.figures) {
        const found = look(figure);
        turn(figure, found);
      }
      bullets = bullets.filter((b) => at - b.at < FLIGHT);
      ghosts = ghosts.filter((g) => at - g.at < FADE);
    },
    /** Position zwischen dem letzten und diesem Schritt. */
    between(figure: Figure, share: number): Point {
      const from = before.get(figure.id);
      if (!from) return figure;
      return { x: from.x + (figure.x - from.x) * share, y: from.y + (figure.y - from.y) * share };
    },
    look,
    shaking,
    bullets: () => bullets,
    ghosts: () => ghosts,
  };
}

export type Animations = ReturnType<typeof createAnimations>;
