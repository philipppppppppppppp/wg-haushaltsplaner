/**
 * Erzeugt die Startstellungen für „Endspiel“ (src/endspiel/positions.ts und die Lösungen für den
 * Test). Aufruf nach `npm run build -w spiele`:
 *   node spiele/scripts/endspiel-stellungen.mjs
 * Alles hängt an festen Zahlen, derselbe Lauf ergibt dieselbe Liste.
 *
 * Weg: Der Rechner spielt gegen sich selbst und macht dabei ab und zu einen beliebigen Zug
 * (Schwarz öfter). Aus jeder Partie wird höchstens eine Stellung genommen. Sie bleibt nur, wenn
 * es kein Matt in bis zu drei Zügen gibt (vollständig geprüft) und eine Strahlsuche ein Matt in
 * vier bis zehn Zügen gegen den Spielgegner findet.
 */
import { writeFileSync } from 'node:fs';
import { chooseMove } from '../dist/endspiel/bot.js';
import { inCheck, legalMoves, makeMove } from '../dist/endspiel/moves.js';
import { copyPosition, parseFen, toFen } from '../dist/endspiel/position.js';
import { choices, material, positionKey, stateFrom, turn } from '../dist/endspiel/rules.js';
import { createRng } from '../dist/lib/rng.js';

const WANTED = 40;
const BEAM = 70;
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const count = (position, color) => position.board.filter((p) => p * color > 0).length;

/** Sieht die Stellung nach einer Partie aus, in der Weiß klar besser steht? */
function suitable(position) {
  const white = count(position, 1);
  const black = count(position, -1);
  const lead = material(position, 1) - material(position, -1);
  const sized = white >= 4 && white <= 9 && black >= 4 && black <= 9;
  return sized && lead >= 3 && lead <= 9 && position.side === 1 && !inCheck(position);
}

function selfPlay(rng) {
  const position = parseFen(START);
  const found = [];
  for (let ply = 0; ply < 160; ply += 1) {
    const moves = legalMoves(position);
    if (moves.length === 0 || position.halfmove >= 60) break;
    const wild = rng.below(100) < (position.side === 1 ? 6 : 22);
    makeMove(position, wild ? moves[rng.below(moves.length)] : chooseMove(position));
    if (suitable(position)) found.push({ fen: toFen({ ...position, castling: 0, ep: -1, halfmove: 0 }) });
  }
  return found;
}

/** Gibt es ein Matt in höchstens `depth` Zügen? Vollständig. */
function mateWithin(state, depth) {
  for (const { uci } of choices(state)) {
    const next = turn(state, uci);
    if (next.outcome === 'matt') return true;
    if (depth > 1 && next.outcome === 'laeuft' && mateWithin(next, depth - 1)) return true;
  }
  return false;
}

/** Wie nahe ist Weiß dem Matt? Wenig Luft für den schwarzen König zählt am meisten. */
function promise(state) {
  const { position } = state;
  const black = copyPosition(position);
  black.side = -1;
  black.ep = -1;
  const moves = legalMoves(black);
  const king = position.board.indexOf(-6);
  const own = position.board.indexOf(6);
  const file = king % 8;
  const rank = Math.floor(king / 8);
  const edge = Math.min(file, 7 - file) + Math.min(rank, 7 - rank);
  const gap = Math.abs(file - (own % 8)) + Math.abs(rank - Math.floor(own / 8));
  const kingMoves = moves.filter((m) => (m & 63) === king).length;
  return (
    material(position, 1) * 12 -
    material(position, -1) * 14 -
    kingMoves * 9 -
    moves.length -
    edge * 4 -
    gap * 2
  );
}

/** Strahlsuche: je Zugtiefe die aussichtsreichsten Stellungen weiterverfolgen. */
function solve(start) {
  let front = [start];
  const known = new Set();
  for (let depth = 1; depth <= 10; depth += 1) {
    const next = [];
    for (const state of front) {
      for (const { uci } of choices(state)) {
        const after = turn(state, uci);
        if (after.outcome === 'matt') return after.moves;
        if (after.outcome !== 'laeuft') continue;
        const key = positionKey(after.position);
        if (known.has(key)) continue;
        known.add(key);
        next.push({ after, value: promise(after) });
      }
    }
    front = next.sort((a, b) => b.value - a.value).slice(0, BEAM).map((entry) => entry.after);
  }
  return null;
}

const rng = createRng(66);
const list = [];
const pawnSets = new Set();
for (let game = 1; list.length < WANTED && game < 4000; game += 1) {
  const found = selfPlay(rng);
  if (found.length === 0) continue;
  const { fen } = found[rng.below(found.length)];
  const state = stateFrom(fen);
  if (state.outcome !== 'laeuft' || mateWithin(state, 3)) continue;
  const solution = solve(state);
  if (!solution || solution.length < 4) continue;
  const shape = fen.split(' ')[0];
  if (pawnSets.has(shape)) continue;
  pawnSets.add(shape);
  list.push({ fen, line: solution.join(',') });
  console.log(list.length, game, solution.length, fen);
}

const target = (name) => new URL(`../src/endspiel/${name}`, import.meta.url);
writeFileSync(
  target('positions.ts'),
  `/* Erzeugt mit scripts/endspiel-stellungen.mjs, nicht von Hand ändern. */
export const POSITIONS: readonly string[] = [
${list.map(({ fen }) => `  '${fen}',`).join('\n')}
];
`,
);
writeFileSync(
  target('solutions.fixture.ts'),
  `/* Erzeugt mit scripts/endspiel-stellungen.mjs: je Startstellung ein Matt gegen den Gegner. */
export const SOLUTIONS: readonly string[] = [
${list.map(({ line }) => `  '${line}',`).join('\n')}
];
`,
);
console.log(`${list.length} Stellungen`);
