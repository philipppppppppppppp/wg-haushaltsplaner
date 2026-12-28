/*
 * Die laufende Fahrt hinter der Zeichenfläche: rechnet in festen Schritten, solange gefahren wird,
 * und meldet Stand und Ende an den Spielrahmen. Angehalten (vor dem ersten Halten, im
 * Hintergrund, bei der Nachfrage) wartet sie auf erneutes Halten.
 */
import {
  createRide,
  encode,
  FLIP_POINTS,
  replay,
  step,
  STEP,
  STEPS_PER_SECOND,
  type Ride,
} from 'spiele/ueberschlag';
import type { GameProps } from '../types';
import { between, groundAt, piecesOf, type Pose } from './scene';
import { createSpring, kick, settleSpring } from './spring';
import { END_TEXT, flipText, restText } from './text';
import type { View } from './draw';

/** So oft wird während der Fahrt gemeldet: 4-mal je Sekunde. */
const REPORT_STEPS = STEPS_PER_SECOND / 4;
/** Höchstens so viel Zeit holt ein Bild nach. */
const MAX_FRAME = 0.1;
/** So viele Schritte in der Luft, bis das Aufsetzen federt. */
const HOP = 12;
/** Tiefer wird nicht gezeichnet: Wer in die Lücke fällt, liegt auf dem Parkett. */
const FLOOR_Y = -9.25;

export type Phase = 'start' | 'faehrt' | 'pause' | 'ende';

export interface Options extends Pick<GameProps, 'seed' | 'log' | 'onScore' | 'onDone'> {
  /** „Bewegung reduzieren“: ohne Federung. */
  calm: boolean;
  /** `passed` null: Standbild, die Kamera springt an ihre Stelle. */
  paint: (view: View & { speed: number }, passed: number | null) => void;
  say: (text: string) => void;
  phase: (phase: Phase) => void;
}

const poseOf = (ride: Ride): Pose => ({
  x: ride.x,
  y: ride.y,
  angle: ride.angle,
  wheel: ride.wheelAngle,
});

const speedOf = (ride: Ride) => (ride.car.rear.vx + ride.car.front.vx) / 2;

export function createParty(options: Options) {
  const { seed, log, calm, onScore, onDone } = options;
  const ride = (log ? replay(seed, log) : null) ?? createRide(seed);
  const pieces = piecesOf(ride.track);
  const spring = createSpring();
  /** Was gerade gedrückt ist: Tasten und höchstens ein Zeiger. */
  const held = new Set<string>();
  /** Ein Tipp zwischen zwei Bildern zählt für mindestens einen Schritt. */
  let tapped = false;
  let running = false;
  let before = poseOf(ride);
  let frame = 0;
  let last = 0;
  let spare = 0;
  let bonus = 0;
  let toggles = ride.toggles.length;
  let reported = ride.steps;
  let rest = restText(ride);
  let restAt = ride.steps;

  function view(share: number) {
    const pose = between(before, poseOf(ride), share);
    const y = Math.max(FLOOR_Y, pose.y);
    return {
      ...pose,
      y,
      pieces,
      ground: groundAt(ride.track, pose.x, pose.y),
      sag: ride.end ? 0 : spring.offset,
      speed: speedOf(ride),
    };
  }

  const still = () => options.paint(view(1), null);

  function report() {
    if (ride.steps - restAt >= REPORT_STEPS || !running) {
      rest = restText(ride);
      restAt = ride.steps;
    }
    reported = ride.steps;
    toggles = ride.toggles.length;
    onScore({ score: ride.score, rest, log: encode(ride), gain: bonus, pause });
    bonus = 0;
  }

  function halt() {
    running = false;
    held.clear();
    tapped = false;
    spare = 0;
    before = poseOf(ride);
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function pause() {
    if (!running) return;
    halt();
    options.phase('pause');
    report();
  }

  function finish() {
    halt();
    options.phase('ende');
    report();
    const reason = END_TEXT[ride.end!];
    // Den Grund sagt schon die Statuszeile des Rahmens an.
    options.say(`${ride.score} Punkte.`);
    onDone(encode(ride), reason);
  }

  function suspend(air: number, fall: number) {
    if (calm) return;
    if (air > HOP && ride.car.air === 0) kick(spring, fall);
    settleSpring(spring, STEP);
  }

  function advance() {
    before = poseOf(ride);
    const { air } = ride.car;
    const fall = -(ride.car.rear.vy + ride.car.front.vy) / 2;
    const flips = ride.flips.length;
    step(ride, held.size > 0 || tapped);
    tapped = false;
    suspend(air, fall);
    const flip = ride.flips[flips];
    if (flip) {
      const points = FLIP_POINTS[Math.min(flip.count, FLIP_POINTS.length) - 1]!;
      bonus += points;
      options.say(flipText(flip.count, points));
    }
    if (ride.end) finish();
    else if (flip || toggles !== ride.toggles.length || ride.steps - reported >= REPORT_STEPS) {
      report();
    }
  }

  function animate(now: number) {
    const passed = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    spare += passed;
    while (running && spare >= STEP) {
      spare -= STEP;
      advance();
    }
    options.paint(view(running ? spare / STEP : 1), passed);
    if (running) frame = requestAnimationFrame(animate);
  }

  function run() {
    running = true;
    options.phase('faehrt');
    frame = requestAnimationFrame((now) => {
      last = now;
      animate(now);
    });
  }

  return {
    ride,
    redraw: still,
    pause,
    start() {
      options.phase(ride.end ? 'ende' : ride.steps ? 'pause' : 'start');
      report();
      if (ride.end) onDone(encode(ride), END_TEXT[ride.end]);
    },
    /** `source`: `zeiger…` oder der Name einer Taste. */
    press(source: string) {
      const second = source.startsWith('zeiger') && [...held].some((s) => s.startsWith('zeiger'));
      if (ride.end || second) return;
      held.add(source);
      tapped = true;
      if (running) return;
      if (!ride.steps) options.say('Die Fahrt läuft.');
      run();
    },
    release(source: string) {
      held.delete(source);
    },
    letGo() {
      held.clear();
    },
    stop: halt,
  };
}

export type Party = ReturnType<typeof createParty>;
