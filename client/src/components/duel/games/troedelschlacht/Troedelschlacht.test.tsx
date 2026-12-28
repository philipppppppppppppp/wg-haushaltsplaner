import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  CARDS,
  createMatch,
  decode,
  encode,
  handOf,
  MAX_STEPS,
  score,
  step,
  STEPS_PER_SECOND,
} from 'spiele/troedelschlacht';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameFrame } from '../GameFrame';
import { findGame, type MiniGameEntry } from '../registry';
import { nearestSpot } from './aim';
import { createAnimations, direction } from './anim';
import { loadImages } from './images';
import { HINT_KEY, START_DELAY } from './party';
import { fieldAt, imageX, imageY, layoutFor, lift } from './projection';
import { createNews, fallenText, missingText, NEWS_GAP, timeText } from './text';
import Troedelschlacht from './Troedelschlacht';

vi.mock('./images', () => ({
  SOURCES: {},
  loadImages: vi.fn(() =>
    Promise.resolve(new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : {}) })),
  ),
}));

const WIDTH = 390;
const HEIGHT = 600;
const drawn = vi.fn();
/** Eine Zeichenfläche, die alles annimmt und Bilder mitzählt. */
const context = new Proxy({} as Record<string, unknown>, {
  get: (target, key: string) => {
    if (key === 'drawImage') return drawn;
    if (key === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (key === 'canvas') return { width: WIDTH, height: HEIGHT };
    return target[key] ?? (target[key] = vi.fn());
  },
  set: (target, key: string, value) => {
    target[key] = value;
    return true;
  },
});

const frames = new Map<number, (now: number) => void>();
let clock = 0;
let ids = 0;
let hidden = false;

/** `count` Bilder von je `steps` Spielschritten. */
function play(count: number, steps = 1) {
  act(() => {
    for (let i = 0; i < count; i += 1) {
      const waiting = [...frames.values()];
      frames.clear();
      clock += (1000 / STEPS_PER_SECOND) * steps * 1.000001;
      for (const frame of waiting) frame(clock);
    }
  });
}

beforeEach(() => {
  frames.clear();
  hidden = false;
  vi.stubGlobal('requestAnimationFrame', (frame: (now: number) => void) => {
    frames.set((ids += 1), frame);
    return ids;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: WIDTH,
    bottom: HEIGHT,
    width: WIDTH,
    height: HEIGHT,
  } as DOMRect);
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() =>
    hidden ? 'hidden' : 'visible',
  );
  drawn.mockClear();
  // jsdom kennt nur den ersten Zeiger.
  Element.prototype.setPointerCapture = () => {};
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

interface Report {
  log: string;
  score: number;
  rest: string;
  pause: () => void;
}

async function open(seed = 1, log = '') {
  const onScore = vi.fn();
  const onDone = vi.fn();
  const view = render(<Troedelschlacht seed={seed} log={log} onScore={onScore} onDone={onDone} />);
  await act(async () => {});
  return { ...view, onScore, onDone };
}

const area = () => screen.getByRole('application');
const last = (spy: ReturnType<typeof vi.fn>) => spy.mock.lastCall![0] as Report;
const inputs = (report: Report) => decode(report.log)!.inputs;
const cards = () => screen.getAllByRole('button', { name: /Kleingeld/ });
const coins = () => screen.getByRole('img', { name: /^Kleingeld/ }).getAttribute('aria-label');
const HINT = 'Karte wählen, dann auf deinen Tisch tippen.';

/** Bildschirmpunkt zu einer Stelle in Einheiten. */
function clientOf(x: number, y: number) {
  const layout = layoutFor(WIDTH, HEIGHT);
  return {
    clientX: layout.left + imageX(x) * layout.scale,
    clientY: layout.top + imageY(y) * layout.scale,
  };
}

function tap(x: number, y: number, pointerType = 'mouse') {
  const at = { ...clientOf(x, y), pointerId: 5, button: 0, pointerType };
  fireEvent.pointerDown(area(), at);
  fireEvent.pointerUp(area(), at);
}

function press(card: HTMLElement) {
  const at = { pointerId: 3, button: 0, clientX: 40, clientY: HEIGHT + 50 };
  fireEvent.pointerDown(card, at);
  fireEvent.pointerUp(card, at);
  fireEvent.click(card);
}

/** Eine Startzahl, bei der nach der ersten Karte eine andere zu teuer ist. */
function seedWithExpensiveSecond() {
  for (let seed = 1; seed < 200; seed += 1) {
    const [first, second] = handOf(createMatch(seed), 0);
    if (CARDS[first!].cost + CARDS[second!].cost > 6) return seed;
  }
  throw new Error('keine Startzahl');
}

describe('Trödelschlacht bedienen', () => {
  it('wartet kurz, zeigt den Hinweis und startet nach 3 s von selbst', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { onScore } = await open();
    expect(last(onScore)).toMatchObject({ score: 0, log: '0', rest: 'Gleich geht es los' });
    expect(screen.getByText(HINT)).toBeVisible();
    expect(area()).toHaveFocus();
    expect(area()).toHaveAttribute('data-autofocus');
    expect(cards()).toHaveLength(3);
    expect(coins()).toBe('Kleingeld: 5 von 10');
    expect(drawn).toHaveBeenCalled();
    expect(frames.size).toBe(0);
    act(() => void vi.advanceTimersByTime(START_DELAY));
    play(21);
    expect(last(onScore).rest).toBe('1:59');
  });

  it('Karte antippen, Feld antippen: gesetzt, bezahlt, die Partie läuft', async () => {
    const { onScore } = await open();
    press(cards()[0]!);
    expect(cards()[0]).toHaveAttribute('aria-pressed', 'true');
    press(cards()[0]!);
    expect(cards()[0]).toHaveAttribute('aria-pressed', 'false');
    press(cards()[0]!);
    tap(5000, 9000);
    expect(inputs(last(onScore))).toEqual([{ step: 0, slot: 0, x: 10, y: 18 }]);
    expect(screen.queryByText(HINT)).toBeNull();
    expect(localStorage.getItem(HINT_KEY)).toBe('1');
    expect(coins()).not.toBe('Kleingeld: 5 von 10');
    expect(screen.getByText(/ gesetzt\.$/)).toBeInTheDocument();
    play(2);
    expect(frames.size).toBe(1);
    play(40);
    const report = last(onScore);
    expect(report.score).toBe(score(1, report.log));
  });

  it('auf die Seite des Gegners getippt bleibt die Karte; knapp daneben rückt sie heran', async () => {
    const { onScore } = await open();
    press(cards()[0]!);
    tap(5000, 25000);
    expect(inputs(last(onScore))).toEqual([]);
    expect(cards()[0]).toHaveAttribute('aria-pressed', 'true');
    tap(5000, 15500);
    expect(inputs(last(onScore))).toHaveLength(1);
    expect(inputs(last(onScore))[0]!.y).toBeLessThan(30);
  });

  it('1 wählt, Pfeile zielen, Enter setzt', async () => {
    const { onScore } = await open();
    fireEvent.keyDown(area(), { key: '1' });
    expect(cards()[0]).toHaveAttribute('aria-pressed', 'true');
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown']) fireEvent.keyDown(area(), { key });
    fireEvent.keyDown(area(), { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(area(), { key: 'ArrowUp', ctrlKey: true });
    fireEvent.keyDown(area(), { key: 'x' });
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(inputs(last(onScore))).toEqual([{ step: 0, slot: 0, x: 10, y: 22 }]);
  });

  it('Klick ohne Zeiger wählt und führt den Fokus aufs Feld', async () => {
    await open();
    cards()[1]!.focus();
    fireEvent.click(cards()[1]!);
    expect(cards()[1]).toHaveAttribute('aria-pressed', 'true');
    expect(area()).toHaveFocus();
  });

  it('eine Karte lässt sich aufs Feld ziehen, mit dem Finger ein Stück höher', async () => {
    const { onScore } = await open();
    const card = cards()[0]!;
    const down = { pointerId: 4, button: 0, pointerType: 'touch', clientX: 40, clientY: HEIGHT + 50 };
    const to = { ...down, ...clientOf(8000, 8000) };
    fireEvent.pointerDown(card, down);
    fireEvent.pointerMove(card, to);
    fireEvent.pointerUp(card, to);
    const [input] = inputs(last(onScore));
    expect(input!.x).toBe(16);
    expect(input!.y).toBeGreaterThan(16);
  });

  it('ein abgebrochener oder neben das Feld gezogener Griff setzt nichts', async () => {
    const { onScore } = await open();
    const card = cards()[0]!;
    const down = { pointerId: 4, button: 0, clientX: 40, clientY: HEIGHT + 50 };
    fireEvent.pointerDown(card, down);
    fireEvent.pointerMove(card, { ...down, clientY: HEIGHT + 90 });
    fireEvent.pointerUp(card, { ...down, clientY: HEIGHT + 90 });
    fireEvent.pointerDown(area(), { pointerId: 8, button: 2 });
    fireEvent.pointerDown(area(), { ...down, ...clientOf(8000, 8000) });
    fireEvent.pointerCancel(area(), down);
    fireEvent.pointerMove(area(), { ...clientOf(8000, 8000), pointerType: 'mouse' });
    fireEvent.pointerLeave(area());
    fireEvent.contextMenu(area());
    expect(inputs(last(onScore))).toEqual([]);
  });

  it('zu teuer: gedämpft, benannt und nicht gesetzt', async () => {
    const seed = seedWithExpensiveSecond();
    const { onScore } = await open(seed);
    press(cards()[0]!);
    tap(5000, 9000);
    const dear = cards()[1]!;
    expect(dear).toHaveAccessibleName(/noch nicht bezahlbar$/);
    expect(dear).toHaveClass('is-teuer');
    press(dear);
    tap(5000, 9000);
    expect(inputs(last(onScore))).toHaveLength(1);
    expect(cards()[1]).toHaveAttribute('aria-pressed', 'true');
  });

  it('im Hintergrund hält es an; erst „Weiter“ geht es weiter', async () => {
    const { onScore } = await open();
    press(cards()[0]!);
    tap(5000, 9000);
    play(30);
    hidden = true;
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(frames.size).toBe(0);
    const stopped = last(onScore).log;
    press(cards()[0]!);
    tap(12000, 9000);
    expect(last(onScore).log).toBe(stopped);
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull();
    expect(area()).toHaveFocus();
    play(10);
    expect(decode(last(onScore).log)!.steps).toBeGreaterThanOrEqual(decode(stopped)!.steps);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(screen.queryByRole('button', { name: 'Weiter' })).toBeNull();
  });

  it('Drehen des Geräts hält an', async () => {
    let resize = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    await open();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(844);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(330);
    act(() => resize());
    expect(screen.getByRole('button', { name: 'Weiter' })).toBeVisible();
  });

  it('nach dem Neuladen steht sie an derselben Stelle und wartet', async () => {
    const match = createMatch(1);
    for (let i = 0; i < 300; i += 1) step(match);
    const log = encode(match);
    const { onScore } = await open(1, log);
    expect(last(onScore)).toMatchObject({ log, rest: '1:45', score: score(1, log) });
    expect(screen.getByRole('button', { name: 'Weiter' })).toBeVisible();
    expect(frames.size).toBe(0);
  });

  it('spielt bis zum Ende: Ansagen, Satz, Punkte wie nachgerechnet', async () => {
    const { onScore, onDone } = await open(3);
    const said = new Set<string>();
    press(cards()[0]!);
    tap(3500, 13000);
    for (let i = 0; i < MAX_STEPS && !onDone.mock.calls.length; i += 100) {
      play(50, 2);
      said.add(document.querySelector('[aria-live]')!.textContent);
    }
    const end = last(onScore);
    expect(onDone).toHaveBeenCalledWith(end.log, expect.stringMatching(/um\.|Tischuhr/));
    expect(end.score).toBe(score(3, end.log));
    expect([...said].some((text) => text.includes(`${end.score} Punkte.`))).toBe(true);
    play(40);
    expect(frames.size).toBe(0);
    press(cards()[0]!);
    expect(cards()[0]).toHaveAttribute('aria-pressed', 'false');
    // Wieder geöffnet zeigt dasselbe Protokoll gleich das Ende.
    const again = await open(3, end.log);
    expect(again.onDone).toHaveBeenCalledWith(end.log, onDone.mock.calls[0]![1]);
  }, 30_000);

  it('eine zu teure Karte sagt, was fehlt, und gleitet zurück', async () => {
    const seed = seedWithExpensiveSecond();
    const { onScore } = await open(seed);
    press(cards()[0]!);
    tap(5000, 9000);
    const log = last(onScore).log;
    const [first] = handOf(createMatch(seed), 0);
    press(cards()[1]!);
    tap(9000, 9000);
    const missing = CARDS[handOf(createMatch(seed), 0)[1]!].cost - (5 - CARDS[first!].cost);
    expect(document.querySelector('[aria-live]')!.textContent).toContain(missingText(missing));
    expect(missingText(2)).toBe('Dafür fehlen 2 Münzen.');
    expect(missingText(1)).toBe('Dafür fehlt 1 Münze.');
    expect(last(onScore).log).toBe(log);
    expect(cards()[1]).toHaveAttribute('aria-pressed', 'true');
    // Die Bewegung läuft aus, auch ohne laufende Partie.
    play(10);
    expect(inputs(last(onScore))).toHaveLength(1);
  });

  it('sagt am Ende nicht, was die Statuszeile des Rahmens schon sagt', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { onDone } = await open();
    act(() => void vi.advanceTimersByTime(START_DELAY));
    for (let i = 0; i < MAX_STEPS && !onDone.mock.calls.length; i += 100) play(50, 2);
    expect(onDone).toHaveBeenCalledWith(expect.any(String), 'Deine Tischuhr ist gefallen.');
    const said = document.querySelector('[aria-live]')!.textContent;
    expect(said).toMatch(/\d+ Punkte\.$/);
    expect(said).not.toContain('Tischuhr');
  }, 30_000);

  it('„Beenden“ hält an; abgeschickt wird der gezeigte Stand', async () => {
    const onFinish = vi.fn();
    const game = findGame('troedelschlacht') as MiniGameEntry;
    render(
      <GameFrame game={game} seed={1} storageKey="run-9" onLeave={vi.fn()} onFinish={onFinish} />,
    );
    await screen.findByRole('application');
    await act(async () => {});
    press(cards()[0]!);
    tap(3500, 13000);
    play(200, 2);
    fireEvent.click(screen.getByRole('button', { name: 'Beenden' }));
    const question = screen.getByRole('dialog', { name: /beenden\?$/ });
    const shown = Number(/\d+/.exec(question.textContent)![0]);
    play(50);
    await act(async () => {
      fireEvent.click(
        [...question.querySelectorAll('button')].find((b) => b.textContent === 'Beenden')!,
      );
    });
    const [log, points] = onFinish.mock.lastCall as [string, number];
    expect(points).toBe(shown);
    expect(points).toBe(score(1, log));
  });
});

describe('Rechnen rund um die Zeichenfläche', () => {
  it('das Feld passt mit Rand auf hohe und breite Flächen und lässt sich zurückrechnen', () => {
    for (const [width, height] of [
      [390, 560],
      [700, 330],
    ] as const) {
      const layout = layoutFor(width, height);
      const left = layout.left + imageX(0) * layout.scale;
      const right = layout.left + imageX(18000) * layout.scale;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(width);
      const back = fieldAt(layout, left, layout.top + imageY(32000) * layout.scale);
      expect(back.x).toBeCloseTo(0);
      expect(back.y).toBeCloseTo(32000);
    }
    expect(lift(16000)).toBeGreaterThan(0);
    expect(lift(5000)).toBe(0);
  });

  it('die Blickrichtung wechselt erst deutlich über der Grenze', () => {
    expect(direction(0, 1000)).toBe(0);
    expect(direction(1000, 0)).toBe(2);
    expect(direction(0, -1000)).toBe(4);
    const near = (degrees: number) =>
      [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)] as const;
    expect(direction(...near(28), 0)).toBe(0);
    expect(direction(...near(40), 0)).toBe(1);
    expect(direction(...near(350), 1)).toBe(0);
  });

  it('beim Laufen dreht sich eine Figur erst, wenn die Richtung 0,2 s anhält', () => {
    const match = createMatch(1);
    const figure = { id: 9, state: 'walk', faceX: 0, faceY: 1000 } as (typeof match.figures)[number];
    match.figures.push(figure);
    const anim = createAnimations();
    const steps = (faceX: number, faceY: number, count: number) => {
      Object.assign(figure, { faceX, faceY });
      for (let i = 0; i < count; i += 1) anim.react(match, [], i / STEPS_PER_SECOND);
      return anim.look(figure).dir;
    };
    expect(steps(0, 1000, 1)).toBe(0);
    // Hin und her in jedem Schritt: Das Bild bleibt.
    for (let i = 0; i < 20; i += 1) expect(steps(i % 2 ? 0 : 1000, i % 2 ? 1000 : 0, 1)).toBe(0);
    expect(steps(1000, 0, 4)).toBe(0);
    expect(steps(1000, 0, 1)).toBe(2);
  });

  it('Stupser, Kugeln und Umgekippte entstehen aus den Ereignissen', () => {
    const match = createMatch(1);
    const anim = createAnimations();
    for (let i = 0; i < 1500 && !match.end; i += 1) {
      const before = [...match.figures];
      anim.remember(match);
      step(match);
      anim.react(match, before, i / STEPS_PER_SECOND);
      if (anim.ghosts().length && anim.bullets().length) break;
    }
    expect(anim.ghosts().length).toBeGreaterThan(0);
    const figure = match.figures[0]!;
    expect(anim.between(figure, 1)).toMatchObject({ x: figure.x, y: figure.y });
  });

  it('die nächste erlaubte Stelle höchstens zwei Fächer weit', () => {
    const match = createMatch(1);
    expect(nearestSpot(match, 'katze', { x: 5000, y: 9000 })).toEqual({ x: 5000, y: 9000 });
    expect(nearestSpot(match, 'katze', { x: 5000, y: 16000 })!.y).toBeLessThan(15000);
    expect(nearestSpot(match, 'katze', { x: 5000, y: 20000 })).toBeNull();
  });

  it('Ansagen kommen gebündelt, höchstens alle 4 s; das Ende sofort', () => {
    vi.useFakeTimers();
    const say = vi.fn();
    const news = createNews(say);
    news.add('Eins.');
    news.add('Zwei.');
    news.add('Drei.');
    expect(say.mock.calls).toEqual([['Eins.']]);
    vi.advanceTimersByTime(NEWS_GAP);
    expect(say).toHaveBeenLastCalledWith('Zwei. Drei.');
    news.add('Vier.');
    news.now('Ende.');
    expect(say).toHaveBeenLastCalledWith('Vier. Ende.');
    news.stop();
    expect(timeText(84)).toBe('1:24');
    expect([1, 3, 4, 6].map(fallenText)).toEqual([
      'Dein Wecker ist gefallen.',
      'Deine Tischuhr ist gefallen.',
      'Ein Wecker des Gegners ist gefallen.',
      'Die Tischuhr des Gegners ist gefallen.',
    ]);
  });
});

describe('Trödelschlacht ohne Bilder', () => {
  it('zählt erst herunter, wenn die Bilder da sind, und setzt vorher nichts', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let arrive = () => {};
    const images = new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : {}) });
    vi.mocked(loadImages).mockReturnValueOnce(
      new Promise((resolve) => (arrive = () => resolve(images as never))),
    );
    const { onScore } = await open();
    expect(screen.getByRole('status')).toHaveTextContent('Die Bilder werden geladen');
    press(cards()[0]!);
    tap(5000, 9000);
    act(() => void vi.advanceTimersByTime(START_DELAY * 3));
    expect(frames.size).toBe(0);
    expect(last(onScore)).toMatchObject({ log: '0', rest: 'Gleich geht es los' });
    await act(async () => arrive());
    expect(screen.queryByText(/Die Bilder werden geladen/)).toBeNull();
    act(() => void vi.advanceTimersByTime(START_DELAY));
    play(21);
    expect(last(onScore).rest).toBe('1:59');
  });

  it('meldet den Ladefehler, hält die Uhr an und lädt auf Knopfdruck neu', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.mocked(loadImages).mockRejectedValueOnce(new Error('Bild fehlt'));
    const { onScore } = await open();
    expect(screen.getByRole('alert')).toHaveTextContent('Die Bilder konnten nicht geladen werden.');
    act(() => void vi.advanceTimersByTime(START_DELAY * 3));
    expect(frames.size).toBe(0);
    expect(last(onScore).rest).toBe('Gleich geht es los');
    await act(async () =>
      void fireEvent.click(screen.getByRole('button', { name: 'Noch einmal laden' })),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => void vi.advanceTimersByTime(START_DELAY));
    play(21);
    expect(last(onScore).rest).toBe('1:59');
  });
});
