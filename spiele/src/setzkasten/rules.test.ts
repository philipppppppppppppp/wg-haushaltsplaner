import {
  canFit,
  canPlace,
  createState,
  isOver,
  linesCompletedBy,
  place,
  type Move,
  type Piece,
  type Slot,
  type State,
} from './rules.js';
import { SHAPES } from './shapes.js';

const piece = (id: string, material = 0): Piece => {
  const { cells, width, height } = SHAPES.find((shape) => shape.id === id)!;
  return { shape: id, cells, width, height, material };
};

/** Zustand mit gemaltem Brett („#“ belegt, fehlende Zeilen leer) und gewählter Auswahl. */
function position(rows: string[], hand: string[], patch: Partial<State> = {}): State {
  const board = Array.from({ length: 64 }, (_, i) =>
    rows[Math.floor(i / 8)]?.[i % 8] === '#' ? 5 : null,
  );
  return { ...createState(1), board, hand: hand.map((id) => piece(id)), ...patch };
}

const move = (slot: Slot, column: number, row: number): Move => ({ piece: slot, column, row });

/** Der erste mögliche Zug, oder null am Ende. */
function firstMove(state: State, fromEnd = false): Move | null {
  const cells = Array.from({ length: 64 }, (_, i) => (fromEnd ? 63 - i : i));
  for (const slot of [0, 1, 2] as const) {
    const i = cells.find((c) => canPlace(state, move(slot, c % 8, Math.floor(c / 8))));
    if (i !== undefined) return move(slot, i % 8, Math.floor(i / 8));
  }
  return null;
}

describe('Teile', () => {
  it('alle verlangten Formen in allen Drehungen, ohne Doppelte', () => {
    const pictures = SHAPES.map((s) => `${s.width}x${s.height}:${JSON.stringify(s.cells)}`);
    expect(new Set(pictures).size).toBe(SHAPES.length);
    expect(SHAPES.map((s) => s.cells.length).sort((a, b) => a - b)).toEqual([
      1, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 9,
    ]);
    expect(SHAPES.every((s) => s.cells.every(([x, y]) => x < s.width && y < s.height))).toBe(true);
  });

  it('große Teile kommen seltener als kleine', () => {
    const counts = new Map<number, number>();
    for (let seed = 0; seed < 300; seed += 1) {
      for (const { cells } of createState(seed).queue) {
        counts.set(cells.length, (counts.get(cells.length) ?? 0) + 1);
      }
    }
    expect(counts.get(9)!).toBeLessThan(counts.get(3)!);
    expect(counts.get(9)!).toBeLessThan(counts.get(2)!);
  });
});

describe('gleiche Startlage', () => {
  it('die Teile hängen nur von der Zahl ab, nicht von den Zügen', () => {
    for (const seed of [0, 7, 4294967295]) {
      const hands = (fromEnd: boolean) => {
        let state = createState(seed);
        const seen = [state.hand];
        for (let next = firstMove(state, fromEnd); next; next = firstMove(state, fromEnd)) {
          state = place(state, next)!.state;
          if (state.placed % 3 === 0) seen.push(state.hand);
        }
        return seen;
      };
      const [one, two] = [hands(false), hands(true)];
      const shared = Math.min(one.length, two.length);
      expect(shared).toBeGreaterThan(1);
      expect(one.slice(0, shared)).toEqual(two.slice(0, shared));
    }
    expect(createState(3).queue).not.toEqual(createState(4).queue);
  });

  it('jedes Teil hat ein Material von 0 bis 5', () => {
    const materials = createState(9).queue.map((p) => p.material);
    expect(materials.every((m) => Number.isInteger(m) && m >= 0 && m <= 5)).toBe(true);
    expect(new Set(materials).size).toBeGreaterThan(1);
  });
});

describe('Legen', () => {
  it('ein Punkt je Stein, das Teil verschwindet aus der Auswahl', () => {
    const before = position([], ['t4a', 'dot', 'o3']);
    const result = place(before, move(0, 2, 3))!;
    expect(result.points).toBe(4);
    expect(result.state.score).toBe(4);
    expect(result.state.hand.map((p) => p?.shape)).toEqual([undefined, 'dot', 'o3']);
    expect(result.state.board.filter((c) => c !== null)).toHaveLength(4);
    expect(before.board.every((c) => c === null)).toBe(true);
  });

  it('nach dem dritten Teil kommen die nächsten drei', () => {
    let state = createState(11);
    for (let i = 0; i < 3; i += 1) state = place(state, firstMove(state)!)!.state;
    expect(state.hand).toEqual(state.queue.slice(3, 6));
  });

  it('außerhalb, belegt, schon gelegt oder keine ganze Zahl: unmöglich', () => {
    const state = position(['#'], ['i2h', 'dot', 'dot'], { hand: [piece('i2h'), null, null] });
    for (const wrong of [
      move(0, 7, 0),
      move(0, -1, 0),
      move(0, 0, 8),
      move(0, 0, -1),
      move(0, 0, 0),
      move(0, 1.5, 0),
      move(0, 0, 0.5),
      move(1, 3, 3),
    ]) {
      expect(canPlace(state, wrong)).toBe(false);
      expect(place(state, wrong)).toBeNull();
      expect(linesCompletedBy(state, wrong)).toEqual({ rows: [], columns: [] });
    }
    expect(canFit(state, 1)).toBe(false);
  });
});

describe('Räumen und Punkte', () => {
  const almostRow = ['#######.', '#'];

  it('eine Reihe: 1 je Stein und 10, die Reihe ist leer', () => {
    const state = position(almostRow, ['dot', 'dot', 'dot']);
    expect(linesCompletedBy(state, move(0, 7, 0))).toEqual({ rows: [0], columns: [] });
    const result = place(state, move(0, 7, 0))!;
    expect(result.points).toBe(11);
    expect(result.rows).toEqual([0]);
    expect(result.state.streak).toBe(1);
    expect(result.state.board.slice(0, 8).every((c) => c === null)).toBe(true);
    expect(result.state.board[8]).toBe(5);
  });

  it('Reihe und Spalte gleichzeitig: 40 Punkte, die Kreuzung zählt für beide', () => {
    const rows = ['.#######', ...Array<string>(7).fill('#')];
    const result = place(position(rows, ['dot', 'dot', 'dot']), move(0, 0, 0))!;
    expect([result.rows, result.columns]).toEqual([[0], [0]]);
    expect(result.points).toBe(1 + 40);
    expect(result.state.board.every((c) => c === null)).toBe(true);
  });

  it('Serie: ab dem zweiten Zug in Folge 5 · Länge, eine Pause beginnt neu', () => {
    const state = position(almostRow, ['dot', 'dot', 'dot'], { streak: 2 });
    const third = place(state, move(0, 7, 0))!;
    expect(third.points).toBe(1 + 10 + 15);
    expect(third.state.streak).toBe(3);
    const pause = place(third.state, move(1, 4, 4))!;
    expect(pause.points).toBe(1);
    expect(pause.state.streak).toBe(0);
  });
});

describe('Ende', () => {
  it('nichts passt mehr', () => {
    const rows = Array.from({ length: 8 }, (_, y) => (y % 2 ? '.#.#.#.#' : '#.#.#.#.'));
    const state = position(rows, ['o2', 'i2h', 'i2v']);
    expect(isOver(state)).toBe(true);
    expect(isOver(position(rows, ['o2', 'dot', 'o3']))).toBe(false);
  });

  it('nach 30 Teilen ist Schluss, auch wenn noch Platz wäre', () => {
    const state = position([], ['dot', 'dot', 'dot'], { placed: 29 });
    const last = place(state, move(0, 0, 0))!.state;
    expect(last.placed).toBe(30);
    expect(isOver(last)).toBe(true);
    expect(place(last, move(1, 5, 5))).toBeNull();
    // Nach Teil 30 gibt es keine neue Auswahl.
    const end = place(position([], ['dot', 'dot', 'dot'], { placed: 29 }), move(0, 1, 1))!;
    expect(end.state.hand).toEqual([null, null, null]);
  });
});
