import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRide, decode, score, STEP } from 'spiele/ueberschlag';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadImages } from './images';
import { RIDES } from '../../../../../../spiele/src/ueberschlag/solutions.fixture';
import { GameFrame } from '../GameFrame';
import { findGame, type MiniGameEntry } from '../registry';
import { createCamera, follow } from './camera';
import { between, groundAt, piecesOf } from './scene';
import { createSpring, kick, settleSpring } from './spring';
import Ueberschlag from './Ueberschlag';

vi.mock('./images', () => ({
  SOURCES: {},
  loadImages: vi.fn(() =>
    Promise.resolve(new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : {}) })),
  ),
}));

const drawn = vi.fn();
/** Eine Zeichenfläche, die alles annimmt und Bilder mitzählt. */
const context = new Proxy({} as Record<string, unknown>, {
  get: (target, key: string) =>
    key === 'drawImage' ? drawn : (target[key] ?? (target[key] = vi.fn())),
  set: (target, key: string, value) => {
    target[key] = value;
    return true;
  },
});

/** Die Bildfolge von Hand: jedes Bild dauert genau so lange, wie der Test will. */
const frames = new Map<number, (now: number) => void>();
let clock = 0;
let ids = 0;
let hidden = false;

/** `count` Bilder von je `steps` Physikschritten. */
function play(count: number, steps = 1) {
  act(() => {
    for (let i = 0; i < count; i += 1) {
      const waiting = [...frames.values()];
      frames.clear();
      clock += STEP * 1000 * steps * 1.000001;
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
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(700);
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() =>
    hidden ? 'hidden' : 'visible',
  );
  drawn.mockClear();
  // jsdom kennt nur den ersten Zeiger.
  Element.prototype.setPointerCapture = () => {};
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function open(seed = 1, log = '') {
  const onScore = vi.fn();
  const onDone = vi.fn();
  const view = render(<Ueberschlag seed={seed} log={log} onScore={onScore} onDone={onDone} />);
  await act(async () => {});
  return { ...view, onScore, onDone };
}

interface Report {
  log: string;
  score: number;
  rest: string;
  gain: number;
  pause: () => void;
}

const area = () => screen.getByRole('application');
const last = (spy: ReturnType<typeof vi.fn>) => spy.mock.lastCall![0] as Report;
const steps = (report: Report) => decode(report.log)!.steps;
const space = (type: 'keyDown' | 'keyUp', repeat = false) =>
  fireEvent[type](area(), { key: ' ', repeat });
const HINT = /^Halten gibt Gas/;
const RESUME = 'Halten, um weiterzufahren.';

/** Die Punkte im Bild sind immer die, die der Server aus dem Protokoll rechnet. */
function expectFair(seed: number, onScore: ReturnType<typeof vi.fn>) {
  for (const [report] of onScore.mock.calls as [Report][]) {
    expect(report.score).toBe(score(seed, report.log));
  }
}

describe('Überschlag bedienen', () => {
  it('wartet am Start auf das erste Halten und zeigt Foto und Hinweis', async () => {
    const { onScore } = await open();
    expect(last(onScore)).toMatchObject({ score: 0, log: '0', rest: 'Noch 2710 cm' });
    expect(screen.getByText(HINT)).toBeVisible();
    expect(area()).toHaveFocus();
    expect(area()).toHaveAttribute('data-autofocus');
    expect(frames.size).toBe(0);
    expect(drawn).toHaveBeenCalled();
  });

  it('Halten mit dem Zeiger fährt; nur der erste Finger zählt', async () => {
    const { onScore } = await open();
    fireEvent.pointerDown(area(), { button: 2, pointerId: 9 });
    expect(frames.size).toBe(0);
    fireEvent.pointerDown(area(), { button: 0, pointerId: 1 });
    expect(area()).toHaveAttribute('data-zeiger');
    expect(screen.queryByText(HINT)).toBeNull();
    expect(screen.getByText('Die Fahrt läuft.')).toBeInTheDocument();
    play(121);
    fireEvent.pointerDown(area(), { button: 0, pointerId: 2 });
    fireEvent.pointerUp(area(), { button: 0, pointerId: 2 });
    play(30);
    expect(decode(last(onScore).log)!.toggles).toEqual([0]);
    fireEvent.pointerUp(area(), { button: 0, pointerId: 1 });
    play(2);
    expect(decode(last(onScore).log)!.toggles).toHaveLength(2);
    expect(last(onScore).score).toBeGreaterThan(50);
    expectFair(1, onScore);
  });

  it('Leertaste, Pfeil hoch und Enter halten; Losgelassen wird überall', async () => {
    const { onScore } = await open();
    fireEvent.keyDown(area(), { key: 'x' });
    expect(frames.size).toBe(0);
    for (const key of [' ', 'ArrowUp', 'Enter']) {
      fireEvent.keyDown(area(), { key });
      play(40);
      fireEvent.keyDown(area(), { key, repeat: true });
      fireEvent.keyUp(window, { key });
      play(40);
    }
    expect(decode(last(onScore).log)!.toggles).toHaveLength(6);
    expectFair(1, onScore);
  });

  it('ein Tipp zwischen zwei Bildern geht nicht verloren', async () => {
    const { onScore } = await open();
    space('keyDown');
    fireEvent.keyUp(window, { key: ' ' });
    play(3);
    expect(decode(last(onScore).log)!.toggles[0]).toBe(0);
  });

  it('kein Kontextmenü; Fensterwechsel und Fokusverlust lassen los', async () => {
    const { onScore } = await open();
    expect(fireEvent.contextMenu(area())).toBe(false);
    for (const leave of [() => fireEvent.blur(window), () => fireEvent.blur(area())]) {
      space('keyDown');
      play(30);
      act(() => void leave());
      play(3);
      expect(decode(last(onScore).log)!.toggles.length % 2).toBe(0);
    }
  });

  it('im Hintergrund steht die Fahrt und wartet auf neues Halten, ohne Schritte zu verlieren', async () => {
    const { onScore } = await open();
    space('keyDown');
    play(61);
    act(() => void fireEvent(document, new Event('visibilitychange')));
    expect(screen.queryByText(RESUME)).toBeNull();
    hidden = true;
    act(() => void fireEvent(document, new Event('visibilitychange')));
    expect(screen.getByText(RESUME)).toBeVisible();
    const paused = last(onScore);
    expect(steps(paused)).toBe(60);
    play(50);
    expect(steps(last(onScore))).toBe(60);
    hidden = false;
    clock += 60_000;
    space('keyDown');
    play(31);
    act(() => void fireEvent(window, new Event('pagehide')));
    expect(steps(last(onScore))).toBe(90);
    expectFair(1, onScore);
  });

  it('höchstens 4-mal je Sekunde neu „Noch … cm“, gemeldet wird auch bei jedem Tastenwechsel', async () => {
    const { onScore } = await open();
    space('keyDown');
    play(121);
    // Start, erster Schritt mit Wechsel und 4 je Sekunde.
    expect(onScore.mock.calls.length).toBeLessThanOrEqual(6);
    const rests = new Set((onScore.mock.calls as [Report][]).map(([r]) => r.rest));
    expect(rests.size).toBeLessThanOrEqual(5);
  });

  it('setzt ein Protokoll fort und wartet dort', async () => {
    const first = await open();
    space('keyDown');
    play(200);
    act(() => last(first.onScore).pause());
    const saved = last(first.onScore);
    first.unmount();
    const again = await open(1, saved.log);
    expect(last(again.onScore)).toMatchObject({ log: saved.log, score: saved.score });
    expect(screen.getByText(RESUME)).toBeVisible();
    expect(frames.size).toBe(0);
  });

  it('ein unbrauchbares Protokoll beginnt von vorn', async () => {
    const { onScore } = await open(1, 'quatsch!');
    expect(last(onScore).log).toBe('0');
  });

  it('ganze Fahrt mit Überschlägen: Ansagen, Zugewinn, Ziel; Punkte wie beim Server', async () => {
    const solution = RIDES[0]!;
    const { toggles, steps: total } = decode(solution.log)!;
    const { onScore, onDone } = await open(solution.seed);
    let next = 0;
    const toggle = () => {
      space(next % 2 ? 'keyUp' : 'keyDown');
      next += 1;
    };
    const said = new Set<string>();
    toggle();
    play(1);
    for (let i = 0; i < total; i += 1) {
      if (toggles[next] === i) toggle();
      play(1);
      said.add(screen.getByRole('application').parentElement!.querySelector('[aria-live]')!.textContent);
    }
    const end = last(onScore);
    expect(end).toMatchObject({ log: solution.log, score: solution.score, rest: 'Noch 0 cm' });
    expect(onDone).toHaveBeenCalledWith(solution.log, 'Im Ziel.');
    // Der Grund steht in der Statuszeile des Rahmens, angesagt wird er nur dort.
    expect([...said]).toContain(`${solution.score} Punkte.`);
    expect([...said].join()).not.toContain('Im Ziel.');
    expect([...said].some((text) => /Überschlag, \d+ Punkte\./.test(text))).toBe(true);
    const gains = (onScore.mock.calls as [Report][]).reduce((sum, [r]) => sum + r.gain, 0);
    // Alles außer Strecke (ab x = 12) und Ziel sind die gezeigten Überschläge.
    const way = createRide(solution.seed).track.finish - 12;
    const spare = Math.floor(60 - total / 120);
    expect(gains).toBe(solution.score - way - 500 - 20 * spare);
    // Nach dem Ende bewirkt Halten nichts mehr.
    space('keyDown');
    expect(frames.size).toBe(0);
  });

  it('ohne je loszulassen endet die Fahrt, und der Satz nennt, warum', async () => {
    const { onScore, onDone } = await open(2);
    space('keyDown');
    play(1500, 12);
    const end = last(onScore);
    expect(onDone).toHaveBeenCalledWith(end.log, expect.stringMatching(/gefallen\.|geblieben\./));
    expect(end.score).toBe(score(2, end.log));
    // Die noch gedrückte Taste löst nicht den nächsten Knopf aus.
    expect(fireEvent.keyDown(window, { key: 'Enter', repeat: true })).toBe(false);
    // Wieder geöffnet zeigt dasselbe Protokoll gleich das Ende.
    const again = await open(2, end.log);
    expect(again.onDone).toHaveBeenCalledWith(end.log, onDone.mock.calls[0]![1]);
  });

  it('Drehen des Geräts hält an wie der Hintergrund', async () => {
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
    const { onScore } = await open();
    space('keyDown');
    play(30);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(844);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(330);
    act(() => resize());
    expect(screen.getByText(RESUME)).toBeVisible();
    const paused = steps(last(onScore));
    play(30);
    expect(steps(last(onScore))).toBe(paused);
    expect(frames.size).toBe(0);
    space('keyDown');
    play(31);
    act(() => last(onScore).pause());
    expect(steps(last(onScore))).toBe(paused + 30);
  });

  it('nach „Beenden“ und „Abbrechen“ fährt die Leertaste weiter', async () => {
    const game = findGame('ueberschlag') as MiniGameEntry;
    render(
      <GameFrame game={game} seed={1} storageKey="run-8" onLeave={vi.fn()} onFinish={vi.fn()} />,
    );
    await screen.findByRole('application');
    await act(async () => {});
    space('keyDown');
    play(30);
    const end = screen.getByRole('button', { name: 'Beenden' });
    end.focus();
    fireEvent.click(end);
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(area()).toHaveFocus();
    space('keyDown');
    expect(frames.size).toBe(1);
  });

  it('„Beenden“ hält die Fahrt an; abgeschickt wird der gezeigte Stand', async () => {
    const onFinish = vi.fn();
    const game = findGame('ueberschlag') as MiniGameEntry;
    render(
      <GameFrame game={game} seed={1} storageKey="run-7" onLeave={vi.fn()} onFinish={onFinish} />,
    );
    await screen.findByRole('application');
    await act(async () => {});
    space('keyDown');
    play(150);
    fireEvent.click(screen.getByRole('button', { name: 'Beenden' }));
    const question = screen.getByRole('dialog', { name: /beenden\?$/ });
    const shown = Number(/\d+/.exec(question.textContent)![0]);
    play(100);
    await act(async () => {
      fireEvent.click(
        [...question.querySelectorAll('button')].find((b) => b.textContent === 'Beenden')!,
      );
    });
    const [log, points] = onFinish.mock.lastCall as [string, number];
    expect(points).toBe(shown);
    expect(points).toBe(score(1, log));
    expect(decode(log)!.steps).toBe(149);
  });
});

describe('Überschlag zeichnen', () => {
  /** Alle vorskalierten Flächen, die je kopiert wurden; `held` sind die noch belegten. */
  const copied = () =>
    new Set(drawn.mock.calls.map(([image]) => image).filter((i) => i instanceof HTMLCanvasElement));
  const held = () => [...copied()].filter((canvas) => canvas.width > 0);

  /** Fährt die Musterfahrt und zählt, wie viele Flächen höchstens gleichzeitig belegt sind. */
  async function mostHeld() {
    const solution = RIDES[0]!;
    const { toggles, steps: total } = decode(solution.log)!;
    const view = await open(solution.seed);
    let next = 0;
    let most = 0;
    for (let i = 0; i < total; i += 1) {
      if (i === 0 || toggles[next] === i) {
        space(next % 2 ? 'keyUp' : 'keyDown');
        next += 1;
      }
      play(1);
      if (i % 30 === 0) most = Math.max(most, held().length);
    }
    return { ...view, most };
  }

  it('hält nur Zimmer, Parkett und die Bahnteile im Blick; beim Schließen nichts', async () => {
    const { most, unmount } = await mostHeld();
    expect(copied().size).toBeGreaterThan(6);
    // Zimmer, Parkettrand, Parkett und höchstens drei Bahnteile.
    expect(most).toBeLessThanOrEqual(6);
    unmount();
    expect(held()).toHaveLength(0);
  });

  it('hält an sehr großen Flächen höchstens zwei Bahnteile', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(2048);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(2594);
    const { most } = await mostHeld();
    expect(most).toBe(5);
  });

  it('leert bei neuer Größe alles Vorskalierte', async () => {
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
    const before = held();
    expect(before.length).toBeGreaterThan(3);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(844);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(330);
    act(() => resize());
    expect(before.filter((canvas) => canvas.width > 0)).toHaveLength(0);
  });

  it('der Parkettrand ist nur so hoch, wie er gebraucht wird', async () => {
    await open();
    // 390x700: 6 Pixel je cm, Parkett 1200x408, davon blenden die oberen 49 Zeilen ein.
    const heights = [...copied()].filter((c) => c.width === 1200).map((c) => c.height);
    expect(heights.sort((a, b) => a - b)).toEqual([49, 359]);
  });

  it('skaliert jedes Bahnteil einmal und kopiert es danach nur noch', async () => {
    const images = new Map<string | symbol, object>();
    vi.mocked(loadImages).mockResolvedValueOnce(
      new Proxy({} as Record<string, CanvasImageSource>, {
        get: (_, key) => {
          if (key === 'then') return undefined;
          if (!images.has(key)) images.set(key, {});
          return images.get(key);
        },
      }),
    );
    await open();
    space('keyDown');
    play(30);
    const scaled = drawn.mock.calls.filter(([image]) => image === images.get('bahn-start'));
    expect(scaled).toHaveLength(1);
  });
});

describe('Kamera, Gelände und Federung', () => {
  it('hochkant etwa 65 cm, quer etwa 120 cm; bei Tempo voraus, ohne Bewegung nicht', () => {
    const tall = createCamera(780, 1400);
    expect(tall.width / tall.scale).toBeCloseTo(65);
    const wide = createCamera(1280, 700);
    expect(wide.width / wide.scale).toBeCloseTo(120);
    follow(tall, { x: 100, y: 2, speed: 83 }, null, true);
    expect(tall.left).toBeCloseTo(100 - 0.3 * 65);
    follow(tall, { x: 100, y: 2, speed: 83 }, null, false);
    expect(tall.left).toBeCloseTo(100 - 0.22 * 65);
    expect(tall.lift).toBe(0);
    follow(wide, { x: 100, y: 60, speed: 0 }, 0.1, false);
    expect(wide.lift).toBeGreaterThan(0);
  });

  it('der Boden unter dem Auto, über einer Lücke keiner', () => {
    const { track } = createRide(1);
    expect(groundAt(track, 30, 5)).toEqual({ y: 0, angle: 0 });
    expect(groundAt(track, 30, -1)).toBeNull();
    expect(groundAt(track, -20, 5)).toBeNull();
    const pieces = piecesOf(track);
    expect(pieces).toHaveLength(28);
    expect(pieces.at(-1)).toMatchObject({ id: 'ziel', x: track.finish - 60 });
  });

  it('zwischen zwei Schritten nimmt der Winkel den kurzen Weg', () => {
    const from = { x: 0, y: 0, angle: 3.1, wheel: 0 };
    expect(between(from, { x: 2, y: 4, angle: -3.1, wheel: 1 }, 0.5)).toMatchObject({
      x: 1,
      y: 2,
      angle: expect.closeTo(Math.PI, 2),
    });
    expect(between({ ...from, angle: -3.1 }, from, 0.5).angle).toBeCloseTo(-Math.PI, 2);
  });

  it('die Feder sackt beim Aufsetzen und kommt zur Ruhe', () => {
    const spring = createSpring();
    kick(spring, 100);
    settleSpring(spring, STEP);
    expect(spring.offset).toBeLessThan(0);
    for (let i = 0; i < 300; i += 1) settleSpring(spring, STEP);
    expect(Math.abs(spring.offset)).toBeLessThan(0.01);
  });
});

describe('Überschlag ohne Bilder', () => {
  it('fährt nicht los, solange ein Bild fehlt, und lädt auf Knopfdruck neu', async () => {
    vi.mocked(loadImages).mockRejectedValueOnce(new Error('Bild fehlt'));
    const { onScore } = await open();
    expect(screen.getByRole('alert')).toHaveTextContent('Die Bilder konnten nicht geladen werden.');
    space('keyDown');
    expect(frames.size).toBe(0);
    space('keyUp');
    await act(async () =>
      void fireEvent.click(screen.getByRole('button', { name: 'Noch einmal laden' })),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    space('keyDown');
    play(20);
    expect(steps(last(onScore))).toBeGreaterThan(0);
  });
});
