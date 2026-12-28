/** Prüft den Vertrag selbst: Beispiele, Pflichtangaben, Fehlercodes, verdeckte Züge. */
import { readFileSync } from 'node:fs';
import { GAME_IDS } from 'spiele';
import { contract, validateAt, type MediaType } from './contract.js';

const operations = Object.entries(contract.paths).flatMap(([path, methods]) =>
  Object.entries(methods).map(([method, operation]) => ({ path, method, ...operation })),
);

interface Example {
  name: string;
  pointer: string[];
  value: unknown;
}

function examplesOf(media: MediaType, pointer: string[]): Example[] {
  const values = media.examples
    ? Object.values(media.examples).map((example) => example.value)
    : [media.example];
  return values.map((value) => ({ name: pointer.join(' '), pointer, value }));
}

const json = ['content', 'application/json'];
const requestExamples = operations.flatMap(({ path, method, requestBody }) => {
  const media = requestBody?.content?.['application/json'];
  const pointer = ['paths', path, method, 'requestBody', ...json, 'schema'];
  return media ? examplesOf(media, pointer) : [];
});
const successExamples = operations.flatMap(({ path, method, responses }) =>
  Object.entries(responses).flatMap(([status, response]) => {
    const media = response.content?.['application/json'];
    const pointer = ['paths', path, method, 'responses', status, ...json, 'schema'];
    return media ? examplesOf(media, pointer) : [];
  }),
);
const errorExamples = Object.entries(contract.components.responses).flatMap(([name, response]) =>
  examplesOf(response.content!['application/json'], [
    'components',
    'responses',
    name,
    ...json,
    'schema',
  ]),
);

describe('Vertrag', () => {
  it.each([...requestExamples, ...successExamples, ...errorExamples])(
    'Beispiel passt: $name',
    ({ pointer, value }) => {
      expect(value).toBeDefined();
      expect(validateAt(pointer, value)).toEqual([]);
    },
  );

  it('hat je Operation eine eigene operationId, genau ein Tag und AK-IDs', () => {
    expect(new Set(operations.map((o) => o.operationId)).size).toBe(operations.length);
    expect(operations.filter((o) => o.tags.length !== 1)).toEqual([]);
    const ohneAk = operations.filter((o) => !/AK-[A-Z0-9]+-\d/.test(o.description));
    expect(ohneAk.map((o) => o.operationId)).toEqual([]);
  });

  it('kennt genau die Minispiele aus dem Paket spiele/', () => {
    expect(contract.components.schemas.MiniGameId!.enum).toEqual(GAME_IDS);
  });

  it('sagt und zeigt, dass Schere, Stein, Papier genau 3 Runden hat', () => {
    const { rounds } = (contract.components.schemas.DuelResult as { properties?: unknown }).properties as {
      rounds: { description: string; maxItems: number };
    };
    expect(rounds.description).toMatch(/Bei ssp genau 3 Runden/);
    expect(rounds.maxItems).toBe(3);
    const finished = successExamples
      .flatMap(({ value }) => (value as { history?: object[] }).history ?? [value])
      .filter((duel) => (duel as { game?: string; status?: string }).status === 'finished')
      .filter((duel) => (duel as { game: string }).game === 'ssp');
    expect(finished.length).toBeGreaterThan(0);
    for (const duel of finished) {
      expect((duel as { result: { rounds: unknown[] } }).result.rounds).toHaveLength(3);
    }
  });

  it('führt jeden Fehlercode mit derselben Meldung in konventionen.md', () => {
    const doc = readFileSync(
      new URL('../../../docs/api/konventionen.md', import.meta.url),
      'utf8',
    );
    const messages = new Map(
      errorExamples.map(({ value }) => {
        const { error } = value as { error: { code: string; message: string } };
        return [error.code, error.message];
      }),
    );
    for (const code of contract.components.schemas.ErrorCode!.enum!) {
      if (code === 'INTERNER_FEHLER') continue;
      expect(doc).toContain(`| \`${code}\` |`);
      expect(doc).toContain(messages.get(code));
    }
  });
});

describe('Verdeckte Duell-Züge, Protokolle und Punkte (AK-F3-1d, AK-D-1b)', () => {
  const listDuels = ['paths', '/api/duels', 'get', 'responses', '200', ...json];
  const example = contract.paths['/api/duels']!.get!.responses['200']!.content!['application/json']
    .example as { incoming: object[]; history: { result: object }[] };
  const open = example.incoming[0]!;
  const leak = (duel: object) =>
    validateAt([...listDuels, 'schema'], { incoming: [], outgoing: [], history: [duel] });

  it('lässt ein offenes Duell ohne Züge zu', () => {
    expect(leak(open)).toEqual([]);
  });

  it.each([
    ['Züge als eigenes Feld', { ...open, challengerMoves: ['rock', 'rock', 'rock'] }],
    ['ein Ergebnis mit Zügen', { ...open, result: example.history[0]!.result }],
    ['Punkte als eigenes Feld', { ...open, challengerScore: 120 }],
    ['ein Protokoll als eigenes Feld', { ...open, challengerLog: '000' }],
  ])('weist bei offenem Duell %s ab', (_name, duel) => {
    expect(leak(duel)).not.toEqual([]);
  });
});
