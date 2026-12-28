import { decode, encode, MAX_LOG_LENGTH, replay, score } from './log.js';
import { describeMove } from './notation.js';
import { squareAt } from './position.js';
import {
  choices,
  createState,
  playMove,
  points,
  reply,
  stateFrom,
  turn,
  type State,
} from './rules.js';

const ucis = (state: State) => choices(state).map((choice) => choice.uci);
const say = (fen: string, uci: string) => {
  const before = stateFrom(fen);
  const after = playMove(before, uci)!;
  return describeMove(before, after, squareAt(uci.slice(0, 2)), squareAt(uci.slice(2, 4)));
};

describe('besondere Züge', () => {
  it('Rochade zieht den Turm mit, durch ein Schach hindurch geht sie nicht', () => {
    const open = stateFrom('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1');
    expect(ucis(open)).toEqual(expect.arrayContaining(['e1g1', 'e1c1']));
    expect(playMove(open, 'e1g1')!.position.board.slice(4, 8)).toEqual([0, 4, 6, 0]);
    const attacked = stateFrom('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1');
    expect(ucis(attacked)).not.toContain('e1g1');
    expect(say('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1c1')).toBe('Lange Rochade');
    expect(say('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1g1')).toBe('Kurze Rochade');
  });

  it('En passant schlägt den Bauern daneben', () => {
    const fen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
    const after = playMove(stateFrom(fen), 'e5d6')!;
    expect(after.position.board[squareAt('d5')]).toBe(0);
    expect(after.captured).toEqual([-1]);
    expect(say(fen, 'e5d6')).toBe('Bauer schlägt d6 en passant');
  });

  it('Umwandlung in alle vier Figuren', () => {
    const fen = '8/P6k/8/8/8/8/8/4K3 w - - 0 1';
    const state = stateFrom(fen);
    expect(ucis(state).filter((uci) => uci.startsWith('a7'))).toEqual([
      'a7a8q',
      'a7a8r',
      'a7a8b',
      'a7a8n',
    ]);
    expect(choices(state).find((c) => c.uci === 'a7a8n')!.promotion).toBe(2);
    expect(say(fen, 'a7a8q')).toBe('Bauer nach a8, wird Dame');
  });
});

describe('Ende der Partie', () => {
  const mate = stateFrom('6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1');

  it('Matt: 1000, dazu 100 je gespartem Zug und das eigene Material', () => {
    const after = turn(mate, 'd1d8')!;
    expect(after.outcome).toBe('matt');
    expect(points(after)).toBe(1000 + 1100 + 12);
    expect(choices(after)).toEqual([]);
    expect(turn(after, 'g1f1')).toBeNull();
    expect(say('6k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', 'd1d8')).toBe('Dame nach d8, matt');
  });

  it('ohne Matt zählt nur, was seit dem Start dazukam, bei Remis die Hälfte', () => {
    // Sofort beenden bringt trotz Vorsprung nichts.
    expect(points(mate)).toBe(0);
    for (let seed = 0; seed < 40; seed++) expect(points(createState(seed))).toBe(0);
    const fen = '7k/8/5Kp1/8/8/8/8/6Q1 w - - 0 1';
    const stale = turn(stateFrom(fen), 'g1g6')!;
    expect(stale.outcome).toBe('patt');
    expect(points(stale)).toBe(10);
    expect(points({ ...stale, outcome: 'aus' })).toBe(20);
    expect(say(fen, 'g1g6')).toBe('Dame schlägt g6, patt');
  });

  it('die Umwandlung zählt mit, höchstens 780, ein Verlust nie unter 0', () => {
    const state = stateFrom('8/P6k/8/8/8/8/8/4K3 w - - 0 1');
    expect(points(playMove(state, 'a7a8q')!)).toBe(160);
    expect(points({ ...state, start: -100 })).toBe(780);
    expect(points({ ...state, start: 5 })).toBe(0);
  });

  it('ungenügendes Material, 50 Züge und dreifache Wiederholung sind remis', () => {
    expect(stateFrom('4k3/8/8/8/8/8/8/4K3 w - - 0 1').outcome).toBe('material');
    expect(stateFrom('4k3/8/8/8/8/8/8/4KN2 w - - 0 1').outcome).toBe('material');
    expect(stateFrom('4kb2/8/8/8/8/8/8/2B1K3 w - - 0 1').outcome).toBe('material');
    expect(stateFrom('4k1b1/8/8/8/8/8/8/2B1K3 w - - 0 1').outcome).toBe('laeuft');
    expect(stateFrom('4k3/8/8/8/8/8/8/R3K3 w - - 99 1').outcome).toBe('laeuft');
    expect(turn(stateFrom('4k3/8/8/8/8/8/8/R3K3 w - - 99 1'), 'a1a2')!.outcome).toBe('fuenfzig');
    const start = stateFrom('4k3/8/8/8/8/8/8/R3K3 w - - 0 1');
    // Dreimal dieselbe Stellung: die vorige Liste schon zweimal enthalten.
    const once = playMove(start, 'a1a2')!;
    const twice = { ...start, seen: [...start.seen, once.seen.at(-1)!, once.seen.at(-1)!] };
    expect(playMove(twice, 'a1a2')!.outcome).toBe('wiederholung');
  });

  it('wer selbst matt ist, bekommt nichts', () => {
    const lost = turn(stateFrom('3r2k1/8/8/8/8/P7/5PPP/6K1 w - - 0 1'), 'a3a4')!;
    expect(lost.outcome).toBe('verloren');
    expect(points(lost)).toBe(0);
  });

  it('nach zwölf Zügen ist Schluss', () => {
    const state = stateFrom('7k/6pp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1');
    const eleven = { ...state, moves: Array<string>(11).fill('a2a3') };
    const last = turn(eleven, 'a2a3')!;
    expect(last.outcome).toBe('aus');
    expect(turn(last, 'b2b3')).toBeNull();
  });

  it('die Antwort gibt es nur, wenn Schwarz am Zug ist', () => {
    expect(reply(mate)).toBe(mate);
    expect(playMove(playMove(mate, 'g1f1')!, 'f1g1')).toBeNull();
  });
});

describe('Protokoll', () => {
  it('liest und schreibt UCI mit Komma', () => {
    expect(decode('')).toEqual([]);
    expect(decode(encode(['e2e4', 'a7a8q']))).toEqual(['e2e4', 'a7a8q']);
    for (const bad of ['e2e4,', 'e9e4', 'e2e4 e7e5', 'x', Array(13).fill('a2a3').join(',')]) {
      expect(decode(bad)).toBeNull();
    }
    expect(decode('a'.repeat(MAX_LOG_LENGTH + 1))).toBeNull();
  });

  it('spielt nach: gleiches Protokoll, gleicher Stand; Unmögliches ergibt null', () => {
    const state = createState(3);
    const next = turn(state, ucis(state)[0]!)!;
    const log = encode(next.moves);
    expect(replay(3, log)).toEqual(next);
    expect(score(3, log)).toBe(points(next));
    expect(score(3, '')).toBe(points(state));
    expect(score(3, 'a1a1')).toBeNull();
    expect(score(3, '??')).toBeNull();
  });
});
