import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { choices, createState, parseFen, playMove, replay, squareAt, stateFrom } from 'spiele/endspiel';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Endspiel from './Endspiel';
import { step } from './useControls';
import { moveSprites, spritesOf } from './sprites';

/** Für Stellungen, die es unter den Startstellungen so nicht gibt. */
const test = vi.hoisted(() => ({ fen: '' }));
vi.mock('spiele/endspiel', async (original) => {
  const actual = await original<typeof import('spiele/endspiel')>();
  return {
    ...actual,
    createState: (seed: number) =>
      test.fen ? actual.stateFrom(test.fen) : actual.createState(seed),
  };
});
afterEach(() => {
  test.fen = '';
});

const SEED = 0;

function open(log = '') {
  const onScore = vi.fn();
  const onDone = vi.fn();
  const view = render(<Endspiel seed={SEED} log={log} onScore={onScore} onDone={onDone} />);
  return { ...view, onScore, onDone, actor: userEvent.setup() };
}

const square = (name: string) => screen.getByRole('gridcell', { name: new RegExp(`^${name},`) });
/** Antippen in der Feldmitte, Felder 100 × 100. */
const tap = (field: string) =>
  fireEvent.click(square(field), {
    detail: 1,
    clientX: (squareAt(field) % 8) * 100 + 50,
    clientY: (7 - Math.floor(squareAt(field) / 8)) * 100 + 50,
  });
const news = () => screen.getByText((_, element) => element?.getAttribute('aria-live') === 'polite');
const last = (onScore: ReturnType<typeof vi.fn>) =>
  onScore.mock.lastCall![0] as { log: string; score: number; rest: string };

/** Pfeiltasten vom fokussierten Feld zum Ziel. */
async function walk(actor: ReturnType<typeof userEvent.setup>, to: string) {
  const from = Number((document.activeElement as HTMLElement).dataset.square);
  const dx = (squareAt(to) % 8) - (from % 8);
  const dy = Math.floor(squareAt(to) / 8) - Math.floor(from / 8);
  const keys = (count: number, key: string) => (count > 0 ? `{${key}>${count}/}` : '');
  const sequence = [
    keys(dx, 'ArrowRight'),
    keys(-dx, 'ArrowLeft'),
    keys(dy, 'ArrowUp'),
    keys(-dy, 'ArrowDown'),
  ].join('');
  if (sequence) await actor.keyboard(sequence);
}

const first = () => choices(createState(SEED))[0]!;
const name = (index: number) => `${'abcdefgh'[index % 8]}${Math.floor(index / 8) + 1}`;

describe('Endspiel mit der Tastatur', () => {
  it('der Spielrahmen findet das Feld für den Fokus', () => {
    open();
    expect(document.querySelectorAll('[data-autofocus]')).toHaveLength(1);
    expect(document.querySelector('[data-autofocus]')).toHaveFocus();
  });

  it('Figur wählen, ziehen, der Gegner antwortet', async () => {
    const { actor, onScore } = open();
    const { uci, from, to } = first();
    await walk(actor, name(from));
    await actor.keyboard('{Enter}');
    expect(square(name(from))).toHaveAttribute('aria-selected', 'true');
    expect(square(name(to))).toHaveAccessibleName(/möglich|schlagbar/);
    await walk(actor, name(to));
    await actor.keyboard('{Enter}');
    expect(last(onScore).log).toBe(uci);
    expect(last(onScore).rest).toBe('Noch 11 Züge');
    const before = news().textContent;
    await waitFor(() => expect(news()).toHaveTextContent('Gegner:'));
    expect(before).not.toContain('Gegner:');
    expect(screen.getAllByRole('gridcell', { name: /letzter Zug/ })).toHaveLength(2);
    expect(last(onScore).score).toBeGreaterThanOrEqual(0);
  });

  it('Escape hebt die Wahl auf, der Fokus kehrt zur Figur zurück', async () => {
    const { actor } = open();
    const { from, to } = first();
    await walk(actor, name(from));
    await actor.keyboard('{Enter}');
    await walk(actor, name(to));
    await actor.keyboard('{Escape}');
    expect(square(name(from))).toHaveFocus();
    expect(square(name(from))).toHaveAttribute('aria-selected', 'false');
  });

  it('am Rand bleibt der Zeiger stehen', () => {
    expect(step(0, [-1, -1])).toBe(0);
    expect(step(63, [1, 1])).toBe(63);
  });
});

describe('Endspiel mit Finger und Maus', () => {
  it('antippen, antippen; ein zweites Antippen hebt die Wahl auf', () => {
    const { onScore } = open();
    const { uci, from, to } = first();
    tap(name(from));
    tap(name(from));
    expect(square(name(from))).toHaveAttribute('aria-selected', 'false');
    tap(name(from));
    tap(name(to));
    expect(last(onScore).log).toBe(uci);
  });

  it('ziehen: die Figur landet auf dem Feld unter ihr', () => {
    const { onScore } = open();
    const { uci, from, to } = first();
    const rect = { left: 0, top: 0, width: 800, height: 800 } as DOMRect;
    vi.spyOn(screen.getByRole('grid'), 'getBoundingClientRect').mockReturnValue(rect);
    const center = (index: number) => ({
      clientX: (index % 8) * 100 + 50,
      clientY: (7 - Math.floor(index / 8)) * 100 + 50,
    });
    const pointer = { button: 0, pointerId: 1 };
    fireEvent.pointerDown(square(name(from)), { ...pointer, ...center(from) });
    fireEvent.pointerMove(square(name(from)), { ...pointer, ...center(to) });
    fireEvent.pointerUp(square(name(from)), { ...pointer, ...center(to) });
    expect(last(onScore).log).toBe(uci);
  });

  /** Turm auf a1, Feld 100 × 100; `up` in Feldhöhen über der Mitte von a1. */
  function rook() {
    test.fen = '4k3/8/8/8/8/8/8/R3K3 w - - 0 1';
    const view = open();
    const rect = { left: 0, top: 0, width: 800, height: 800 } as DOMRect;
    vi.spyOn(screen.getByRole('grid'), 'getBoundingClientRect').mockReturnValue(rect);
    const at = (up: number, x = 50) => ({ detail: 1, clientX: x, clientY: 750 - up * 100 });
    return { ...view, at };
  }
  const selected = () => square('a1').getAttribute('aria-selected');

  it('Doppeltipp auf den Kopf zieht nicht; später zieht derselbe Tipp', () => {
    const now = vi.spyOn(Event.prototype, 'timeStamp', 'get').mockReturnValue(1000);
    const { onScore, at } = rook();
    fireEvent.click(square('a2'), at(0.6));
    expect(selected()).toBe('true');
    now.mockReturnValue(1200);
    fireEvent.click(square('a2'), at(0.6));
    expect(selected()).toBe('false');
    expect(last(onScore).log).toBe('');
    fireEvent.click(square('a2'), at(0.6));
    now.mockReturnValue(1600);
    fireEvent.click(square('a2'), at(0.6));
    expect(last(onScore).log).toBe('a1a2');
    now.mockRestore();
  });

  // Springer und Läufer ziehen nie gerade nach vorn: bei ihnen das nächste Feld schräg.
  it.each([
    ['König', 'K', 'e1', 'e2'],
    ['Dame', 'Q', 'a1', 'a2'],
    ['Turm', 'R', 'a1', 'a2'],
    ['Bauer', 'P', 'a2', 'a3'],
    ['Läufer', 'B', 'c1', 'd2'],
    ['Springer', 'N', 'b1', 'c3'],
  ])('%s wählen und die Mitte des Zielfelds davor antippen', (_, piece, from, to) => {
    const boards: Record<string, string> = {
      K: '4k3/8/8/8/8/8/7P/4K3',
      Q: '4k3/8/8/8/8/8/8/Q3K3',
      R: '4k3/8/8/8/8/8/8/R3K3',
      P: '4k3/8/8/8/8/8/P7/4K3',
      B: '4k3/8/8/8/8/8/7P/2B1K3',
      N: '4k3/8/8/8/8/8/7P/1N2K3',
    };
    test.fen = `${boards[piece]!} w - - 0 1`;
    const { onScore } = open();
    const rect = { left: 0, top: 0, width: 800, height: 800 } as DOMRect;
    vi.spyOn(screen.getByRole('grid'), 'getBoundingClientRect').mockReturnValue(rect);
    const center = (field: string) => ({
      detail: 1,
      clientX: (squareAt(field) % 8) * 100 + 50,
      clientY: (7 - Math.floor(squareAt(field) / 8)) * 100 + 50,
    });
    fireEvent.click(square(from), center(from));
    fireEvent.click(square(to), center(to));
    expect(last(onScore).log).toBe(from + to);
  });

  it.each([
    ['neben dem Kopf', 1, 90],
    ['über dem Kopf', 1.45, 50],
  ])('das verdeckte Zielfeld bleibt erreichbar: %s', (_, up, x) => {
    const { onScore, at } = rook();
    fireEvent.click(square('a1'), at(0));
    fireEvent.click(square('a2'), at(up, x));
    expect(last(onScore).log).toBe('a1a2');
  });

  it('Ziehen greift auch am Kopf', () => {
    const { onScore, at } = rook();
    const pointer = { button: 0, pointerId: 1 };
    fireEvent.pointerDown(square('a2'), { ...pointer, ...at(0.9) });
    fireEvent.pointerMove(square('a2'), { ...pointer, ...at(2.9) });
    fireEvent.pointerUp(square('a2'), { ...pointer, ...at(2.9) });
    expect(last(onScore).log).toBe('a1a3');
  });

  it('Zurück bricht das Ziehen ab', () => {
    const { onScore, at } = rook();
    const pointer = { button: 0, pointerId: 1 };
    fireEvent.pointerDown(square('a1'), { ...pointer, ...at(0) });
    fireEvent.pointerMove(square('a1'), { ...pointer, ...at(2) });
    fireEvent.popState(window);
    fireEvent.pointerUp(square('a1'), { ...pointer, ...at(2) });
    expect(last(onScore).log).toBe('');
  });
});

describe('Umwandlung, Schach und Ende', () => {
  it('fragt nach der Figur; Escape bricht ab', async () => {
    test.fen = '8/P6k/8/8/8/8/8/4K3 w - - 0 1';
    const { actor, onScore } = open();
    tap('a7');
    tap('a8');
    expect(screen.getByRole('button', { name: 'Dame' })).toHaveFocus();
    await actor.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: 'Bauer umwandeln' })).toBeNull();
    expect(last(onScore).log).toBe('');
    tap('a7');
    tap('a8');
    // Ein Tipp daneben schließt die Wahl, ohne zu ziehen.
    tap('e1');
    expect(screen.queryByRole('group', { name: 'Bauer umwandeln' })).toBeNull();
    expect(square('e1')).toHaveAttribute('aria-selected', 'false');
    tap('a7');
    tap('a8');
    await actor.click(screen.getByRole('button', { name: 'Springer' }));
    expect(last(onScore).log).toBe('a7a8n');
  });

  it('Matt: ein Satz zum Ende', () => {
    test.fen = '6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1';
    const { onDone } = open();
    tap('d1');
    tap('d8');
    expect(onDone).toHaveBeenCalledWith('d1d8', 'Matt im 1. Zug.');
    expect(square('g8')).toHaveAccessibleName('g8, schwarzer König, im Schach');
  });

  it('ein gespeichertes Protokoll wird nachgespielt, ein unbrauchbares verworfen', () => {
    const { uci } = first();
    const { onScore, unmount } = open(uci);
    expect(last(onScore).log).toBe(uci);
    expect(replay(SEED, uci)!.moves).toEqual([uci]);
    unmount();
    expect(last(open('kaputt').onScore).log).toBe('');
  });
});

describe('Figuren beim Ziehen', () => {
  const after = (fen: string, uci: string) => {
    const next = playMove(stateFrom(fen), uci)!;
    const sprites = spritesOf(parseFen(fen).board);
    return moveSprites(sprites, next.position.board, squareAt(uci.slice(0, 2)), squareAt(uci.slice(2, 4)));
  };

  it('bei der Rochade zieht der Turm als dieselbe Figur mit', () => {
    const sprites = after('4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'e1g1');
    expect(sprites.find((s) => s.id === squareAt('h1'))!.square).toBe(squareAt('f1'));
    expect(sprites).toHaveLength(3);
  });

  it('en passant verschwindet der Bauer daneben', () => {
    const sprites = after('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6');
    expect(sprites.map((s) => s.square).sort()).toHaveLength(3);
    expect(sprites.some((s) => s.square === squareAt('d5'))).toBe(false);
  });
});
