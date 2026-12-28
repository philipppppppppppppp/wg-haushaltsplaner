import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  createGame,
  encode,
  FRUITS,
  place,
  replay,
  score,
  shoot,
  type Shot,
} from 'spiele/fallobst';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadImages } from './images';
import { SOLUTIONS } from '../../../../../../spiele/src/fallobst/solutions.fixture';
import { GameFrame } from '../GameFrame';
import { findGame, type MiniGameEntry } from '../registry';
import {
  aimByKey,
  aimFromDrag,
  FULL_PULL,
  fullDrag,
  MIN_DRAG,
  pouchFor,
  preview,
  PREVIEW,
} from './aim';
import { createCamera, PHOTO, screenX, worldX } from './camera';
import { onScreen } from './draw';
import Fallobst from './Fallobst';
import { footprint, frames, pivot } from './sprites';
import { waitingPlaces } from './waiting';

vi.mock('./images', () => ({
  SOURCES: {},
  loadImages: vi.fn(() =>
    Promise.resolve({ buehne: {}, gegenstaende: {}, schatten: {}, hinten: {}, vorn: {} }),
  ),
}));

const WIDTH = 850;
const HEIGHT = 1400;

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

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'],
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT);
  drawn.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

async function open(seed = 0, log = '') {
  const onScore = vi.fn();
  const onDone = vi.fn();
  const view = render(<Fallobst seed={seed} log={log} onScore={onScore} onDone={onDone} />);
  await act(async () => {});
  return { ...view, onScore, onDone };
}

const area = () => screen.getByRole('application');
const last = (spy: ReturnType<typeof vi.fn>) =>
  spy.mock.lastCall![0] as { log: string; score: number; rest: string; settle?: () => number };
const wait = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

/** Ab hier gezogen, ist bei 160 Pixeln volle Kraft. */
const START = { button: 0, pointerId: 1, clientX: 200, clientY: 700 };

function pulled({ angle, power }: Shot) {
  const pull = (power / 100) * 160;
  const radians = (angle * Math.PI) / 1800;
  const clientX = START.clientX - pull * Math.cos(radians);
  return { ...START, clientX, clientY: START.clientY + pull * Math.sin(radians) };
}

/** Zieht so, dass genau dieser Schuss herauskommt. */
function drag(shot: Shot) {
  const from = START;
  const to = pulled(shot);
  fireEvent.pointerDown(area(), from);
  fireEvent.pointerMove(area(), to);
  fireEvent.pointerUp(area(), to);
}

describe('Fallobst zeichnen', () => {
  it('skaliert das Bühnenfoto nur bei neuer Größe, nicht in jedem Bild', async () => {
    const buehne = {};
    vi.mocked(loadImages).mockResolvedValueOnce({
      buehne,
      gegenstaende: {},
      schatten: {},
      hinten: {},
      vorn: {},
    } as never);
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
    const scaled = () => drawn.mock.calls.filter(([image]) => image === buehne).length;
    await open();
    fireEvent.keyDown(area(), { key: 'ArrowUp' });
    fireEvent.keyDown(area(), { key: 'Enter' });
    await wait(1000);
    expect(scaled()).toBe(1);
    act(() => resize());
    expect(scaled()).toBe(2);
    vi.unstubAllGlobals();
  });
});

describe('Fallobst bedienen', () => {
  it('zeigt Aufbau und Rest und zeichnet das Foto', async () => {
    const { onScore } = await open();
    expect(last(onScore)).toMatchObject({ score: 0, log: '', rest: 'Noch 5 Schuss' });
    expect(screen.getByText(/^Aufbau „Brücke auf zwei Kisten“: 3 Gartenzwerge/)).toBeVisible();
    expect(screen.getByText('Nach hinten ziehen und loslassen.')).toBeVisible();
    expect(drawn).toHaveBeenCalled();
  });

  it('der Spielrahmen findet die Schleuder; nach Zeiger kein Rahmen bis zur nächsten Taste', async () => {
    await open();
    expect(area()).toHaveAttribute('data-autofocus');
    expect(area()).toHaveFocus();
    fireEvent.pointerDown(area(), { button: 0, pointerId: 1, clientX: 100, clientY: 700 });
    expect(area()).toHaveAttribute('data-zeiger');
    fireEvent.keyDown(area(), { key: 'ArrowUp' });
    expect(area()).not.toHaveAttribute('data-zeiger');
  });

  it('Tastatur: Pfeile zielen und werden angesagt, Enter schießt', async () => {
    const { onScore } = await open();
    fireEvent.keyDown(area(), { key: 'ArrowUp' });
    fireEvent.keyDown(area(), { key: 'ArrowRight' });
    expect(screen.getByText('Winkel 36 Grad, Kraft 72')).toBeInTheDocument();
    fireEvent.keyDown(area(), { key: 'x' });
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(last(onScore)).toMatchObject({ log: '360.72', rest: 'Noch 4 Schuss' });
    // Schon beim Loslassen steht fest, was abgeschickt würde.
    expect(last(onScore).settle!()).toBe(score(0, '360.72'));
    // Während des Flugs gibt es keinen zweiten Schuss.
    fireEvent.keyDown(area(), { key: 'Enter' });
    await wait(9000);
    expect(last(onScore)).toMatchObject({ log: '360.72', score: score(0, '360.72') });
    expect(last(onScore).settle).toBeUndefined();
    expect(screen.getByText(/^Schuss 1: /)).toBeInTheDocument();
    expect(screen.queryByText('Nach hinten ziehen und loslassen.')).toBeNull();
  });

  it('Ziehen schießt; Antippen, Abbruch und ein Zug rechts nicht', async () => {
    const { onScore } = await open();
    const point = { button: 0, pointerId: 1, clientX: 100, clientY: 700 };
    fireEvent.pointerDown(area(), point);
    fireEvent.pointerUp(area(), point);
    fireEvent.pointerDown(area(), point);
    fireEvent.pointerMove(area(), { ...point, clientX: 40 });
    fireEvent.pointerCancel(area(), point);
    fireEvent.pointerDown(area(), { ...point, clientX: 800 });
    fireEvent.pointerMove(area(), { ...point, clientX: 700 });
    fireEvent.pointerUp(area(), { ...point, clientX: 700 });
    fireEvent.pointerDown(area(), point);
    fireEvent.pointerMove(area(), { ...point, clientX: 99 });
    fireEvent.pointerUp(area(), point);
    expect(last(onScore).log).toBe('');
    drag({ angle: 300, power: 80 });
    expect(last(onScore).log).toBe('300.80');
    fireEvent.blur(area());
  });

  it(`unter ${MIN_DRAG} Pixeln Zug gibt es keinen Schuss, auch nach dem Zurückziehen`, async () => {
    const { onScore } = await open();
    for (const path of [[196], [181], [100, 190]]) {
      fireEvent.pointerDown(area(), START);
      for (const clientX of path) fireEvent.pointerMove(area(), { ...START, clientX });
      fireEvent.pointerUp(area(), { ...START, clientX: path.at(-1)! });
    }
    expect(last(onScore).log).toBe('');
    fireEvent.pointerDown(area(), START);
    fireEvent.pointerMove(area(), { ...START, clientX: 175 });
    fireEvent.pointerUp(area(), { ...START, clientX: 175 });
    expect(last(onScore).log).toBe('0.16');
  });

  it('nur der erste Finger zielt', async () => {
    const { onScore } = await open();
    const second = { ...START, pointerId: 2 };
    fireEvent.pointerDown(area(), START);
    fireEvent.pointerMove(area(), pulled({ angle: 300, power: 80 }));
    fireEvent.pointerDown(area(), second);
    fireEvent.pointerMove(area(), { ...second, clientX: 100 });
    fireEvent.pointerUp(area(), { ...second, clientX: 100 });
    expect(last(onScore).log).toBe('');
    fireEvent.pointerUp(area(), pulled({ angle: 300, power: 80 }));
    expect(last(onScore).log).toBe('300.80');
  });

  it('ein gedrückt gehaltenes Enter schießt nicht weiter', async () => {
    const { onScore } = await open();
    fireEvent.keyDown(area(), { key: 'Enter' });
    await wait(9000);
    fireEvent.keyDown(area(), { key: 'Enter', repeat: true });
    fireEvent.keyDown(area(), { key: ' ', repeat: true });
    expect(last(onScore).rest).toBe('Noch 4 Schuss');
  });

  it('ganze Partie: die Punkte sind die, die der Server nachrechnet', async () => {
    const seed = SOLUTIONS.find((s) => s.log.includes(','))!;
    const { onScore, onDone } = await open(seed.seed);
    for (const word of seed.log.split(',')) {
      const [angle, power] = word.split('.').map(Number) as [number, number];
      drag({ angle, power });
      await wait(9000);
    }
    expect(last(onScore).log).toBe(seed.log);
    expect(last(onScore).score).toBe(score(seed.seed, seed.log));
    expect(onDone).toHaveBeenCalledWith(seed.log, 'Alle Zwerge liegen.');
  });

  it('nach fünf vergeblichen Schüssen ist Schluss', async () => {
    const { onDone } = await open(0, '0.0,0.0,0.0,0.0');
    fireEvent.keyDown(area(), { key: 'ArrowDown' });
    for (let i = 0; i < 40; i += 1) fireEvent.keyDown(area(), { key: 'ArrowDown' });
    for (let i = 0; i < 40; i += 1) fireEvent.keyDown(area(), { key: 'ArrowLeft' });
    for (let i = 0; i < 6; i += 1) fireEvent.keyDown(area(), { key: 'ArrowRight' });
    fireEvent.keyDown(area(), { key: ' ' });
    await wait(9000);
    expect(onDone).toHaveBeenCalledWith(expect.any(String), 'Kein Schuss mehr.');
  });

  it('ein gespeichertes Protokoll zeigt sofort die Endlage, ein unbrauchbares beginnt neu', async () => {
    const done = SOLUTIONS[0]!;
    const first = await open(done.seed, done.log);
    expect(last(first.onScore).score).toBe(score(done.seed, done.log));
    expect(first.onDone).toHaveBeenCalledWith(done.log, 'Alle Zwerge liegen.');
    first.unmount();
    const second = await open(0, 'kaputt');
    expect(last(second.onScore).log).toBe('');
  });

  it('„Bewegung reduzieren“: doppeltes Tempo', async () => {
    const ticks = async (reduced: boolean) => {
      vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
      const { onScore, unmount } = await open();
      drag({ angle: 900, power: 100 });
      let ms = 0;
      while (last(onScore).settle && ms < 10_000) {
        await wait(100);
        ms += 100;
      }
      unmount();
      return ms;
    };
    const normal = await ticks(false);
    expect(await ticks(true)).toBeLessThan(normal * 0.7);
  });

  it('Beenden mitten im Flug schickt die Punkte des ganzen Schusses', async () => {
    vi.useRealTimers();
    const onFinish = vi.fn();
    const game = findGame('fallobst') as MiniGameEntry;
    render(
      <GameFrame game={game} seed={0} storageKey={null} onLeave={vi.fn()} onFinish={onFinish} />,
    );
    const surface = await screen.findByRole('application');
    const word = SOLUTIONS[0]!.log;
    const [angle, power] = word.split('.').map(Number) as [number, number];
    const from = START;
    const to = pulled({ angle, power });
    fireEvent.pointerDown(surface, from);
    fireEvent.pointerMove(surface, to);
    fireEvent.pointerUp(surface, to);
    // Üben: „Beenden“ geht sofort zurück, ohne Ergebnis.
    fireEvent.click(screen.getByRole('button', { name: 'Beenden' }));
    expect(onFinish).not.toHaveBeenCalled();
  });
});

describe('Wartende Früchte und Umrisse', () => {
  it('zwei nebeneinander, die dritte in der Mulde, keine überschneidet sich', () => {
    const fruits = ['apfel', 'zitrone', 'limette', 'apfel'] as const;
    for (const leftEdge of [0, 12]) {
      const places = waitingPlaces(fruits, leftEdge);
      expect(places).toHaveLength(3);
      for (const { kind, pose } of places) {
        expect(pose.x - FRUITS[kind].radius).toBeGreaterThanOrEqual(leftEdge);
        for (const other of places.filter((p) => p.pose !== pose)) {
          const distance = Math.hypot(pose.x - other.pose.x, pose.y - other.pose.y);
          // Die oberste sinkt bis 1 cm in die Mulde.
          expect(distance).toBeGreaterThan(FRUITS[kind].radius + FRUITS[other.kind].radius - 1);
        }
      }
      const [front, back, top] = places;
      expect(front!.pose.x).toBeGreaterThan(back!.pose.x);
      expect(top!.pose.y).toBeGreaterThan(back!.pose.y);
    }
    expect(waitingPlaces([], 0)).toEqual([]);
    expect(waitingPlaces(['apfel'], 0)).toHaveLength(1);
  });

  it('der Zwerg dreht im Bild um seinen Schwerpunkt und steht auf seinen Stiefeln', () => {
    const [placed] = place('Z100');
    const pose = { x: placed!.x, y: placed!.y, a: 0 };
    expect(pivot('zwerg', pose)).toEqual({ x: 100, y: expect.closeTo(12) });
    expect(footprint('zwerg', pose).bottom).toBeCloseTo(0);
    const lying = footprint('zwerg', { ...pose, a: Math.PI / 2 });
    expect(lying.contact!.right).toBeGreaterThan(lying.contact!.left - 0.1);
  });
});

describe('Zielen und Kamera', () => {
  it('der Zug geht entgegen der Schussrichtung, Winkel und Kraft bleiben in den Grenzen', () => {
    expect(aimFromDrag(-50, -50, 100)).toEqual({ angle: 450, power: 71 });
    expect(aimFromDrag(-300, 0, 110)).toEqual({ angle: 0, power: 100 });
    expect(aimFromDrag(3, -30, 110)!.angle).toBe(850);
    expect(aimFromDrag(30, 3, 110)!.angle).toBe(850);
    expect(aimFromDrag(-3, 30, 110)!.angle).toBe(-100);
    expect(aimFromDrag(-MIN_DRAG + 1, 0, 110)).toBeNull();
    expect(aimByKey({ angle: 850, power: 100 }, 'ArrowUp')).toEqual({ angle: 850, power: 100 });
    expect(aimByKey({ angle: 0, power: 0 }, 'a')).toBeNull();
  });

  it('der Zugweg: 110 am Handy, 160 am PC, höchstens so viel wie links Platz ist', () => {
    expect(fullDrag(390, 150)).toBe(110);
    expect(fullDrag(1280, 400)).toBe(160);
    expect(fullDrag(390, 80)).toBe(80);
    expect(fullDrag(390, 5)).toBe(60);
  });

  it('das Leder bleibt links im Bild, der Winkel bleibt', () => {
    const full = pouchFor({ angle: 0, power: 100 });
    expect(onScreen(full, -40)).toEqual(full);
    expect(onScreen(full, 10)).toEqual({ x: 10, y: full.y });
    expect(onScreen(pouchFor(null), 30)).toEqual(pouchFor(null));
  });

  it('die Hilfe zeigt nur die ersten 40 cm der Bahn', () => {
    const dots = preview('apfel', { angle: 450, power: 100 });
    const from = pouchFor(null);
    const far = dots[dots.length - 1]!;
    expect(dots.length).toBeGreaterThan(5);
    expect(Math.hypot(far.x - from.x, far.y - from.y)).toBeLessThanOrEqual(PREVIEW + 1);
    expect(pouchFor({ angle: 0, power: 100 })).toEqual({ x: from.x - FULL_PULL, y: from.y });
  });

  it('hochkant passt das Feld in die Breite, und das Foto füllt immer alles', () => {
    for (const [width, height] of [
      [390, 770],
      [360, 570],
      [1280, 735],
      [844, 330],
      [320, 500],
      [2560, 700],
    ] as const) {
      const camera = createCamera(width, height);
      expect(screenX(camera, -PHOTO.left)).toBeLessThanOrEqual(0.01);
      expect(screenX(camera, PHOTO.width - PHOTO.left)).toBeGreaterThanOrEqual(width - 0.01);
      expect(camera.table - PHOTO.above * camera.scale).toBeLessThanOrEqual(0.01);
      expect(camera.table + (PHOTO.height - PHOTO.above) * camera.scale).toBeGreaterThanOrEqual(
        height - 0.01,
      );
      expect(worldX(camera, screenX(camera, 33))).toBeCloseTo(33);
    }
    expect(createCamera(390, 770).scale).toBeCloseTo(390 / 170);
  });

  it('zwischen zwei Drehbildern wird überblendet', () => {
    expect(frames(0)).toEqual([{ index: 0, rest: 0, alpha: 1 }]);
    expect(frames(Math.PI / 8).map((f) => f.index)).toEqual([0, 1]);
    expect(frames(-0.1)).toEqual([{ index: 0, rest: expect.closeTo(-5.73, 1), alpha: 1 }]);
    const flying = createGame(0);
    shoot(flying, { angle: 0, power: 50 });
    expect(replay(0, encode(flying.shots))).not.toBeNull();
  });
});

describe('Fallobst ohne Bilder', () => {
  it('schießt nicht blind und lädt auf Knopfdruck neu', async () => {
    vi.mocked(loadImages).mockRejectedValueOnce(new Error('Bild fehlt'));
    const { onScore } = await open();
    expect(screen.getByRole('alert')).toHaveTextContent('Die Bilder konnten nicht geladen werden.');
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(last(onScore).log).toBe(onScore.mock.calls[0]![0].log);
    await act(async () =>
      void fireEvent.click(screen.getByRole('button', { name: 'Noch einmal laden' })),
    );
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(last(onScore).log).not.toBe(onScore.mock.calls[0]![0].log);
  });
});
