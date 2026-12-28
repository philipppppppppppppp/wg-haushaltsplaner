/*
 * Die laufende Partie hinter der Zeichenfläche: rechnet in festen Schritten, meldet Stand und Ende
 * an den Spielrahmen und sagt an, was passiert. Gezeichnet und angezeigt wird über `paint` und
 * `hud`. Angehalten (Hintergrund, Drehen, Nachfrage, neu geladen) wartet sie auf „Weiter“.
 */
import {
  CARDS,
  COIN,
  coinsOf,
  createMatch,
  encode,
  handOf,
  MAX_STEPS,
  nextCardOf,
  place,
  points,
  replay,
  RUSH_STEP,
  step,
  STEPS_PER_SECOND,
  type CardId,
  type Figure,
  type Match,
} from 'spiele/troedelschlacht';
import type { GameProps } from '../types';
import { nearestSpot, type Point } from './aim';
import { createAnimations } from './anim';
import type { Glide, Scene } from './draw';
import {
  createNews,
  END_TEXT,
  fallenText,
  LAST_SECONDS,
  missingText,
  placedText,
  timeText,
  WAITING,
} from './text';

/** So oft wird während der Partie gemeldet: jede Sekunde. */
const REPORT_STEPS = STEPS_PER_SECOND;
/** Ohne Einsatz beginnt das Spiel nach dieser Zeit. */
export const START_DELAY = 3000;
const STEP = 1 / STEPS_PER_SECOND;
/** Höchstens so viel Zeit holt ein Bild nach. */
const MAX_FRAME = 0.1;
/** So lange laufen nach dem Ende noch die Bewegungen aus. */
const TAIL = 1;
/** So lange gleitet eine nicht bezahlbare Karte zurück (ms). */
export const GLIDE = 250;
/** Anzeige des Kleingelds in Achteln. */
const EIGHTH = COIN / 8;
/** So lange bleibt der Hinweis höchstens stehen (10 s). */
const HINT_STEPS = 10 * STEPS_PER_SECOND;
export const HINT_KEY = 'wg-troedel-hinweis';

export type Phase = 'start' | 'laeuft' | 'pause' | 'ende';

export interface Hud {
  phase: Phase;
  hand: CardId[];
  next: CardId;
  /** Ganzes Kleingeld und derselbe Stand in Achteln genau. */
  coins: number;
  exact: number;
  slot: number | null;
  hint: boolean;
}

export interface Options extends Pick<GameProps, 'seed' | 'log' | 'onScore' | 'onDone'> {
  paint: (scene: Scene) => void;
  say: (text: string) => void;
  hud: (hud: Hud) => void;
}

function seen(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) !== null;
  } catch {
    return true;
  }
}

function remember(): void {
  try {
    localStorage.setItem(HINT_KEY, '1');
  } catch {
    // Ohne Speicher erscheint der Hinweis beim nächsten Mal wieder.
  }
}

const restored = (seed: number, log: string): Match => (log ? replay(seed, log) : null) ?? createMatch(seed);

export function createParty(options: Options) {
  const { seed, log, onScore, onDone } = options;
  const match = restored(seed, log);
  const anim = createAnimations();
  const news = createNews(options.say);
  let phase: Phase = match.end ? 'ende' : match.step || match.inputs.length ? 'pause' : 'start';
  let slot: number | null = null;
  let aim: Point | null = null;
  let hint = !seen();
  let frame = 0;
  let last = 0;
  let spare = 0;
  let tail = 0;
  let countdown: ReturnType<typeof setTimeout> | undefined;
  let shown = '';
  let glide: Glide | null = null;
  let sliding = 0;
  /** Erst mit den Bildern läuft die Uhr. */
  let loaded = false;

  const running = () => phase === 'laeuft';

  function scene(share: number): Scene {
    const selected = slot === null ? undefined : handOf(match, 0)[slot];
    const at = selected && aim ? nearestSpot(match, selected, aim) : null;
    return {
      match,
      anim,
      share,
      time: Math.max(0, match.step - 1 + share) * STEP + tail,
      selection: selected
        ? { card: selected, at, poor: CARDS[selected].cost > coinsOf(match, 0) }
        : null,
      glide,
    };
  }

  const redraw = () => options.paint(scene(running() ? spare / STEP : 1));

  function hud() {
    const coins = coinsOf(match, 0);
    const exact = Math.floor(match.players[0].coins / EIGHTH) / 8;
    const value: Hud = {
      phase,
      hand: handOf(match, 0),
      next: nextCardOf(match, 0),
      coins,
      exact,
      slot,
      hint: hint && match.step < HINT_STEPS,
    };
    const key = JSON.stringify(value);
    if (key === shown) return;
    shown = key;
    options.hud(value);
  }

  function report() {
    const seconds = Math.ceil((MAX_STEPS - match.step) / STEPS_PER_SECOND);
    const rest = phase === 'start' ? WAITING : timeText(seconds);
    onScore({ score: points(match), rest, log: encode(match), pause });
  }

  /** Nach jeder Änderung außerhalb der Bildfolge. */
  function refresh() {
    hud();
    redraw();
  }

  /** Läuft eigens, weil das Spiel dabei auch stehen kann. */
  function back(card: CardId, from: Point, to: Point) {
    cancelAnimationFrame(sliding);
    const moving: Glide = { card, from, to, p: 0 };
    glide = moving;
    let begin: number | null = null;
    const slide = (now: number) => {
      begin ??= now;
      moving.p = Math.min(1, (now - begin) / GLIDE);
      if (moving.p === 1) glide = null;
      redraw();
      sliding = glide ? requestAnimationFrame(slide) : 0;
    };
    sliding = requestAnimationFrame(slide);
  }

  function halt() {
    clearTimeout(countdown);
    cancelAnimationFrame(frame);
    frame = 0;
    spare = 0;
    anim.remember(match);
  }

  function pause() {
    if (phase !== 'laeuft' && phase !== 'start') return;
    halt();
    phase = 'pause';
    refresh();
    report();
  }

  function finish() {
    phase = 'ende';
    slot = null;
    const reason = END_TEXT[match.end!];
    report();
    // Den Grund sagt schon die Statuszeile des Rahmens an.
    news.now(`${points(match)} Punkte.`);
    onDone(encode(match), reason);
  }

  /** Was die Person hören soll, nachdem ein Schritt gerechnet ist. */
  function announce(first: number) {
    for (const event of match.events) {
      // Beim Ende durch die Tischuhr (Id 3 oder 6) ist ihr Fall der Grund.
      const ends = match.end && event.type === 'fall' && event.id % 3 === 0;
      if (event.type === 'fall' && event.id <= 6 && !ends) news.add(fallenText(event.id));
    }
    const rival = match.figures.find((f: Figure) => f.side === 1 && f.id >= first);
    if (rival) news.add(placedText(1, rival.kind));
    if (match.step === RUSH_STEP) news.add(LAST_SECONDS);
  }

  function advance() {
    anim.remember(match);
    const before = [...match.figures];
    const first = match.nextId;
    step(match);
    anim.react(match, before, (match.step - 1) * STEP);
    announce(first);
    if (match.end) finish();
    else if (match.step % REPORT_STEPS === 0) report();
  }

  function animate(now: number) {
    const passed = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    if (running()) {
      spare += passed;
      while (running() && spare >= STEP) {
        spare -= STEP;
        advance();
      }
    } else tail += passed;
    refresh();
    const more = running() || (phase === 'ende' && tail < TAIL);
    frame = more ? requestAnimationFrame(animate) : 0;
  }

  function run() {
    clearTimeout(countdown);
    phase = 'laeuft';
    frame = requestAnimationFrame((now) => {
      last = now;
      animate(now);
    });
    hud();
    report();
  }

  return {
    match,
    redraw,
    pause,
    start() {
      hud();
      report();
      if (match.end) onDone(encode(match), END_TEXT[match.end]);
    },
    /** Die Bilder sind da: Jetzt beginnt der Countdown. */
    ready() {
      loaded = true;
      if (phase === 'start') countdown = setTimeout(run, START_DELAY);
    },
    /** „Weiter“; wahr, wenn angehalten war. */
    resume(): boolean {
      if (phase !== 'pause' || !loaded) return false;
      run();
      return true;
    },
    /** Karte im Handplatz wählen; null wählt ab. */
    select(next: number | null) {
      if (phase === 'ende') return;
      slot = next;
      refresh();
    },
    selected: () => slot,
    /** Wohin gezielt wird (Zeiger oder Tastatur). */
    aim(point: Point | null) {
      aim = point;
      if (!running()) redraw();
    },
    aimed: () => aim,
    /**
     * Setzt die gewählte Karte möglichst an die Stelle. Geht das nicht, bleibt sie gewählt; fehlt
     * Kleingeld, gleitet sie nach `home` (zur Hand) zurück.
     */
    drop(point: Point, home: Point): boolean {
      if (!loaded || slot === null || phase === 'pause' || phase === 'ende') return false;
      const card = handOf(match, 0)[slot]!;
      const spot = nearestSpot(match, card, point);
      if (!spot) return false;
      const missing = CARDS[card].cost - coinsOf(match, 0);
      if (missing > 0) {
        news.now(missingText(missing));
        back(card, spot, home);
        return false;
      }
      if (!place(match, slot, spot.x, spot.y)) return false;
      slot = null;
      hint = false;
      remember();
      news.add(placedText(0, card));
      if (phase === 'start') run();
      else report();
      refresh();
      return true;
    },
    stop() {
      cancelAnimationFrame(sliding);
      halt();
      news.stop();
    },
  };
}

export type Party = ReturnType<typeof createParty>;
