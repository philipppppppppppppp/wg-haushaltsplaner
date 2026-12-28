/*
 * Die laufende Partie hinter der Zeichenfläche. Sie rechnet mit dem Regelwerk Schritt für Schritt,
 * zeichnet nur, solange sich etwas bewegt, und meldet Punkte und Ende an den Spielrahmen.
 */
import {
  createGame,
  encode,
  gnomesLeft,
  isOver,
  points,
  replay,
  score,
  shoot,
  STEP,
  tick,
  type Game,
  type Shot,
} from 'spiele/fallobst';
import type { GameProps } from '../types';
import { MIN_POWER, pouchFor } from './aim';
import type { View } from './draw';
import type { Pose } from './sprites';
import { endText, intro, restText, result } from './text';

/** So lange schwingt das Leder nach dem Loslassen nach (Sekunden). */
const SWING = 0.5;
const SWING_DECAY = 9;
const SWING_RATE = 34;
/** Höchstens so viel Zeit holt ein Bild nach: Im Hintergrund bleibt das Spiel stehen. */
const MAX_FRAME = 0.1;

export interface Options extends Pick<GameProps, 'seed' | 'log' | 'onScore' | 'onDone'> {
  /** „Bewegung reduzieren“: doppelt so schnell, ohne Nachschwingen. */
  calm: boolean;
  paint: (view: View) => void;
  say: (text: string) => void;
  /** Ob gerade gezielt werden kann. */
  ready: (ready: boolean, shots: number) => void;
}

interface Flight {
  /** Lagen vor dem letzten Schritt, zum Glätten. */
  before: Pose[];
  gained: number;
  gnomes: number;
  /** Zuletzt gemeldete Punkte. */
  seen: number;
  /** Waagrechte Geschwindigkeit beim Abschuss: ändert sich erst mit dem Aufschlag. */
  vx: number;
  hit: boolean;
}

const poseOf = ({ body }: Game['pieces'][number]): Pose => ({ x: body.x, y: body.y, a: body.a });

const mix = (from: number, to: number, t: number) => from + (to - from) * t;

export function createParty(options: Options) {
  const { seed, log, calm, onScore, onDone } = options;
  const game = (log ? replay(seed, log) : null) ?? createGame(seed);
  let aim: Shot | null = null;
  let flight: Flight | null = null;
  let swing: { from: { x: number; y: number }; time: number } | null = null;
  let trail: { x: number; y: number }[] = [];
  let frame = 0;
  let last = 0;
  let spare = 0;

  function pouch() {
    if (!swing) return pouchFor(aim);
    const rest = pouchFor(null);
    const wave = Math.exp(-swing.time * SWING_DECAY) * Math.cos(swing.time * SWING_RATE);
    return { x: mix(rest.x, swing.from.x, wave), y: mix(rest.y, swing.from.y, wave) };
  }

  function view(): View {
    const share = flight ? spare / STEP : 1;
    const items = game.pieces.flatMap((piece, i) => {
      if (piece.body.gone) return [];
      const to = poseOf(piece);
      const from = flight?.before[i] ?? to;
      const pose = {
        x: mix(from.x, to.x, share),
        y: mix(from.y, to.y, share),
        a: mix(from.a, to.a, share),
      };
      return [{ kind: piece.kind, pose }];
    });
    const open = !game.flying && !isOver(game);
    const next = game.shots.length;
    return {
      items,
      loaded: open ? game.fruits[next]! : null,
      waiting: game.fruits.slice(open ? next + 1 : next),
      pouch: pouch(),
      aim,
      trail,
    };
  }

  /** Stand melden; läuft der Schuss noch, rechnet der Rahmen ihn beim Beenden zu Ende. */
  function report() {
    const packed = encode(game.shots);
    onScore({
      score: points(game),
      rest: restText(game),
      log: packed,
      settle: game.flying ? () => score(seed, packed) ?? points(game) : undefined,
    });
  }

  function finishShot(current: Flight) {
    flight = null;
    report();
    options.say(result(game, current.gnomes - gnomesLeft(game), points(game) - current.gained));
    if (isOver(game)) onDone(encode(game.shots), endText(game));
    options.ready(!isOver(game), game.shots.length);
  }

  function advance(current: Flight) {
    current.before = game.pieces.map(poseOf);
    const running = tick(game);
    const projectile = game.pieces[game.pieces.length - 1]!.body;
    // Die Bahn nur im freien Flug: bis die Frucht das erste Mal aufschlägt.
    current.hit ||= Math.abs(projectile.vx - current.vx) > 0.5;
    if (!current.hit && game.ticks % 3 === 0) trail.push({ x: projectile.x, y: projectile.y });
    if (running && points(game) !== current.seen) {
      current.seen = points(game);
      report();
    }
    if (!running) finishShot(current);
  }

  function animate(now: number) {
    const passed = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    if (swing && (swing.time += passed) > SWING) swing = null;
    spare += passed * (calm ? 2 : 1);
    while (flight && spare >= STEP) {
      spare -= STEP;
      advance(flight);
    }
    options.paint(view());
    frame = flight || swing ? requestAnimationFrame(animate) : 0;
  }

  function run() {
    if (frame) return;
    frame = requestAnimationFrame((now) => {
      last = now;
      animate(now);
    });
  }

  return {
    game,
    get aim() {
      return aim;
    },
    redraw: () => options.paint(view()),
    start() {
      report();
      options.say(intro(game));
      options.ready(!isOver(game), game.shots.length);
      if (isOver(game)) onDone(encode(game.shots), endText(game));
    },
    setAim(shot: Shot | null) {
      if (game.flying || isOver(game)) return;
      aim = shot;
      swing = null;
      options.paint(view());
    },
    fire() {
      const shot = aim;
      aim = null;
      if (!shot || shot.power < MIN_POWER) {
        options.paint(view());
        return;
      }
      const gnomes = gnomesLeft(game);
      const gained = points(game);
      if (!shoot(game, shot)) return;
      swing = calm ? null : { from: pouchFor(shot), time: 0 };
      const { vx } = game.pieces[game.pieces.length - 1]!.body;
      flight = { before: game.pieces.map(poseOf), gained, gnomes, vx, hit: false, seen: gained };
      trail = [];
      spare = 0;
      report();
      options.ready(false, game.shots.length);
      run();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    },
  };
}

export type Party = ReturnType<typeof createParty>;
