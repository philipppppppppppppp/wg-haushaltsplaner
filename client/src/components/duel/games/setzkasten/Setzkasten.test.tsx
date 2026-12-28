import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { canPlace, createState, decode, place, replay } from 'spiele/setzkasten';
import { describe, expect, it, vi } from 'vitest';
import { ORIGIN, RASTER } from './geometry';
import { around, fieldAt, lift, spotUnder } from './position';
import Setzkasten from './Setzkasten';

const SEED = 1;
const start = createState(SEED);

function open(log = '') {
  const onScore = vi.fn();
  const onDone = vi.fn();
  const view = render(<Setzkasten seed={SEED} log={log} onScore={onScore} onDone={onDone} />);
  return { ...view, onScore, onDone, actor: userEvent.setup() };
}

const pieces = () => within(screen.getByRole('group', { name: 'Deine Teile' }));
const board = () => screen.getByRole('application');
const news = () => screen.getByText((_, element) => element?.getAttribute('aria-live') === 'polite');
const lastLog = (onScore: ReturnType<typeof vi.fn>) =>
  (onScore.mock.lastCall![0] as { log: string }).log;

/** Rechteck des Kastens: 1000 px breit, damit die Anteile direkt Pixel sind. */
const RECT = { left: 0, top: 0, width: 1000, height: 1000 } as DOMRect;
const center = (index: number) => (ORIGIN + (index + 0.5) * RASTER) * 1000;

describe('Setzkasten mit der Tastatur', () => {
  it('Teil wählen, mit Pfeilen schieben, mit Enter legen; der Fokus geht zum nächsten Teil', async () => {
    const { actor, onScore } = open();
    expect(pieces().getAllByRole('button')[0]).toHaveFocus();
    await actor.keyboard('{Enter}');
    expect(board()).toHaveFocus();
    // Aus der Mitte ganz nach links oben.
    await actor.keyboard('{ArrowLeft>8/}{ArrowUp>8/}');
    expect(news()).toHaveTextContent('Spalte 1, Reihe 1, passt');
    await actor.keyboard('{Enter}');
    expect(lastLog(onScore)).toBe('000');
    const stones = start.hand[0]!.cells.length;
    expect(news()).toHaveTextContent(`${stones} Stein`);
    expect(pieces().getAllByRole('button')).toHaveLength(2);
    expect(pieces().getAllByRole('button')[0]).toHaveFocus();
  });

  it('Escape legt das Teil zurück', async () => {
    const { actor, onScore } = open();
    await actor.keyboard('{Enter}');
    await actor.keyboard('{Escape}');
    const first = pieces().getAllByRole('button')[0]!;
    expect(first).toHaveFocus();
    expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(lastLog(onScore)).toBe('');
  });

  it('auf belegten Feldern passt es nicht', async () => {
    const { actor, onScore } = open('000');
    await actor.keyboard('{Enter}');
    await actor.keyboard('{ArrowLeft>8/}{ArrowUp>8/}{Enter}');
    expect(news()).toHaveTextContent('Dort passt das Teil nicht.');
    expect(lastLog(onScore)).toBe('000');
  });
});

describe('Setzkasten für Vorlesehilfen', () => {
  it('nennt je Reihe die Belegung und beim Bewegen, ob das Fach frei ist', async () => {
    const { actor } = open('000');
    const rows = within(screen.getByRole('list', { name: 'Belegung je Reihe' }));
    const filled = place(start, decode('000')![0]!)!.state.board.slice(0, 8).filter((c) => c !== null);
    expect(rows.getAllByRole('listitem')).toHaveLength(8);
    expect(rows.getAllByRole('listitem')[0]).toHaveTextContent(
      `Reihe 1: ${filled.length} von 8 belegt`,
    );
    await actor.keyboard('{Enter}{ArrowLeft>8/}{ArrowUp>8/}');
    expect(news()).toHaveTextContent(/Spalte 1, Reihe 1, passt nicht, Fach (frei|belegt)/);
  });
});

describe('Setzkasten durch Antippen', () => {
  it('erst das Teil, dann ein Feld: Das Teil liegt mittig darauf', () => {
    const { onScore } = open();
    vi.spyOn(board(), 'getBoundingClientRect').mockReturnValue(RECT);
    fireEvent.click(pieces().getAllByRole('button')[0]!, { detail: 1 });
    fireEvent.click(board(), { detail: 1, clientX: center(4), clientY: center(4) });
    const [move] = decode(lastLog(onScore))!;
    expect(move).toEqual({ piece: 0, ...around(start.hand[0]!, { column: 4, row: 4 }) });
    expect(replay(SEED, lastLog(onScore))).toEqual(place(start, move!)!.state);
  });

  it('ohne gewähltes Teil passiert beim Antippen des Kastens nichts', () => {
    const { onScore } = open();
    fireEvent.click(board(), { detail: 1, clientX: center(0), clientY: center(0) });
    expect(lastLog(onScore)).toBe('');
  });
});

describe('Setzkasten ziehen', () => {
  it('legt das Teil dort ab, wo es über dem Finger schwebt', () => {
    const { onScore } = open();
    vi.spyOn(board(), 'getBoundingClientRect').mockReturnValue(RECT);
    const button = pieces().getAllByRole('button')[0]!;
    const piece = start.hand[0]!;
    // Zeiger so, dass das schwebende Teil genau auf Spalte 3, Reihe 3 liegt.
    const x = (ORIGIN + (2 + piece.width / 2) * RASTER) * 1000;
    const y = (ORIGIN + (2 + piece.height + 1) * RASTER) * 1000;
    const pointer = { button: 0, pointerId: 1, pointerType: 'touch' };
    fireEvent.pointerDown(button, { ...pointer, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(button, { ...pointer, clientX: x, clientY: y });
    fireEvent.pointerUp(button, { ...pointer, clientX: x, clientY: y });
    expect(decode(lastLog(onScore))).toEqual([{ piece: 0, column: 2, row: 2 }]);
  });

  it('Maus: mittig unter dem Zeiger; Finger: darüber', () => {
    const piece = start.hand[0]!;
    const mouse = lift(piece, RECT, 500, 500, true);
    const finger = lift(piece, RECT, 500, 500, false);
    expect(mouse.top + mouse.height / 2).toBeCloseTo(500);
    expect(500 - (finger.top + finger.height)).toBeCloseTo(RASTER * 1000);
    expect(spotUnder(RECT, mouse).column).toBeGreaterThanOrEqual(0);
    expect(fieldAt(RECT, -50, 2000)).toEqual({ column: 0, row: 7 });
  });
});

describe('Ende der Partie', () => {
  it('meldet den Grund und zeigt Teile, die nirgends passen, zurückgenommen', () => {
    // So lange das erste mögliche Teil legen, bis nichts mehr geht.
    let state = createState(SEED);
    let log = '';
    for (let moved = true; moved; ) {
      moved = false;
      for (let i = 0; i < 192 && !moved; i += 1) {
        const move = { piece: (i >> 6) as 0 | 1 | 2, column: i % 8, row: (i >> 3) % 8 };
        if (!canPlace(state, move)) continue;
        state = place(state, move)!.state;
        log += `${move.piece}${move.column}${move.row}`;
        moved = true;
      }
    }
    const { onDone } = open(log);
    expect(onDone).toHaveBeenCalledWith(
      log,
      state.placed >= 30 ? 'Alle 30 Teile sind gelegt.' : 'Nichts passt mehr.',
    );
  });
});
