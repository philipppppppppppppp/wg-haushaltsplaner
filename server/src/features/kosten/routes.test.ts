/** HTTP-Tests für /api/expenses* und /api/expense-stats (US-F4). */
import { apiApp, call, contractLog, operations, urlOf, type Person } from '../../test/apiApp.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['kosten']);
const api = apiApp();
const [anna, ben, cleo] = api.household('Anna', 'Ben', 'Cleo');
const [fremd] = api.household('Fremd');
const solo = api.user('Solo');

const get = (who: Person, url: string) => call(api, who, 'get', url);
const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);

const input = (over: object = {}) => ({
  amountCents: 1000,
  category: 'groceries',
  date: '2026-12-20',
  payerId: anna!.id,
  participantIds: [anna!.id, ben!.id, cleo!.id],
  ...over,
});

async function expense(over: object = {}) {
  const res = await log.check(post(anna!, '/api/expenses', input(over)), 201);
  return {
    id: res.body.id as number,
    url: `/api/expenses/${res.body.id as number}`,
  };
}

genericCases(log, ['kosten']);

it('AK-A-4f: ohne WG 409 KEINE_WG', async () => {
  for (const { method, template } of operations(['kosten'])) {
    await log.check(call(api, solo, method, urlOf(template)), 409, 'KEINE_WG');
  }
});

it('AK-F4-1a, AK-F4-1c, AK-F4-1d: anlegen teilt nach R7, ohne Zweck gilt die Kategorie', async () => {
  for (const title of [undefined, '', '  ']) {
    const res = await log.check(post(anna!, '/api/expenses', input({ title })), 201);
    expect(res.body.title).toBe('Lebensmittel');
    expect(res.body.shares.map((s: { amountCents: number }) => s.amountCents)).toEqual([
      334, 333, 333,
    ]);
  }
});

it('AK-F4-1c: ungültige Beträge, Personen und Felder werden je Feld erklärt', async () => {
  const cases: [string, unknown[]][] = [
    ['amountCents', [undefined, 0, -5, 12.5, '12,50', 10_000_001, 1e300, null]],
    ['category', [undefined, 'auto', 'constructor', '__proto__', 7]],
    ['date', [undefined, '2026-02-30', '2026-13-01', '20.12.2026', 'x'.repeat(5000)]],
    ['payerId', [undefined, 0, 1.5, '1', 999_999, fremd!.id]],
    [
      'participantIds',
      [
        undefined,
        [],
        'alle',
        [anna!.id, anna!.id],
        [anna!.id, '2'],
        [0],
        [999_999],
        [fremd!.id],
        Array.from({ length: 5000 }, (_, i) => i + 1),
      ],
    ],
    ['title', ['x'.repeat(61), 'x'.repeat(50_000), 5, null]],
  ];
  const before = await log.check(get(anna!, '/api/expense-stats'), 200);
  for (const [field, values] of cases) {
    for (const value of values) {
      const body = input({ [field]: value });
      const res = await log.check(post(anna!, '/api/expenses', body), 400, 'UNGUELTIGE_EINGABE');
      expect(Object.keys(res.body.error.fields), `${field} ${String(value)}`).toEqual([field]);
      expect(res.body.error.fields[field]).not.toBe('Bitte prüfe diesen Wert.');
    }
  }
  const after = await log.check(get(anna!, '/api/expense-stats'), 200);
  expect(after.body).toEqual(before.body);
});

it('AK-F4-1e, AK-F4-2a, AK-F4-2b: ändern, löschen, zurückholen', async () => {
  const own = await expense({ title: 'Pizza' });
  const changed = await log.check(
    call(api, ben!, 'put', own.url).send(input({ amountCents: 1250, title: 'Pizza groß' })),
    200,
  );
  expect(changed.body).toMatchObject({
    title: 'Pizza groß',
    amountCents: 1250,
    myShareCents: 417,
  });
  await log.check(call(api, ben!, 'delete', own.url), 200);
  await log.check(call(api, ben!, 'delete', own.url), 404, 'NICHT_GEFUNDEN');
  await log.check(call(api, ben!, 'put', own.url).send(input()), 404, 'NICHT_GEFUNDEN');
  await log.check(post(cleo!, `${own.url}/restore`), 403, 'NUR_URHEBER_ODER_ADMIN');
  const back = await log.check(post(ben!, `${own.url}/restore`), 200);
  expect(back.body.id).toBe(own.id);
  await log.check(post(ben!, `${own.url}/restore`), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
  await log.check(call(api, ben!, 'delete', own.url), 200);
  api.clock.advance(11);
  await log.check(post(anna!, `${own.url}/restore`), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
});

it('AK-F4-3a, AK-F4-3d: Monate seitenweise, gefiltert, Vorgabe 2 Monate', async () => {
  await expense({ date: '2026-09-02', category: 'leisure', amountCents: 500 });
  await expense({ date: '2026-10-02' });
  const page = (await log.check(get(anna!, '/api/expenses'), 200)).body;
  expect(page.months.map((m: { month: string }) => m.month)).toEqual(['2026-12', '2026-10']);
  expect([page.olderMonths, page.nextBefore]).toEqual([1, '2026-10']);
  const older = await log.check(get(anna!, '/api/expenses?months=24&before=2026-10'), 200);
  expect([older.body.months[0].month, older.body.nextBefore]).toEqual(['2026-09', null]);
  const filtered = await log.check(get(anna!, '/api/expenses?category=leisure'), 200);
  expect(filtered.body.months).toMatchObject([{ month: '2026-09', totalCents: 500 }]);
});

it('AK-F4-3b, AK-F4-3c: Auswertung des aktuellen und eines leeren Monats', async () => {
  const current = await log.check(get(anna!, '/api/expense-stats'), 200);
  expect(current.body.month).toBe('2026-12');
  const empty = await log.check(get(anna!, '/api/expense-stats?month=1999-01'), 200);
  expect(empty.body).toMatchObject({ totalCents: 0, byCategory: [] });
});

it('Q-ZU-1: falsche Monate und Filter ergeben 400 mit Feldname', async () => {
  const bad = ['', '2026-13', '2026-00', '26-12', 'Dezember', `2026-12${'0'.repeat(9000)}`];
  const queries: [string, string][] = [
    ...bad.map((v): [string, string] => ['month', `/api/expense-stats?month=${v}`]),
    ...bad.map((v): [string, string] => ['before', `/api/expenses?before=${v}`]),
    ['month', '/api/expense-stats?month=2026-12&month=2026-11'],
    ['category', '/api/expenses?category=auto'],
    ['category', '/api/expenses?category=rent&category=other'],
    ...['', '0', '25', '-1', '1.5', 'zwei', '9'.repeat(9000)].map((v): [string, string] => [
      'months',
      `/api/expenses?months=${v}`,
    ]),
  ];
  for (const [field, url] of queries) {
    const res = await log.check(get(anna!, url), 400, 'UNGUELTIGE_EINGABE');
    expect(Object.keys(res.body.error.fields), url.slice(0, 80)).toEqual([field]);
  }
});

it('Q-SE-3: Ausgaben einer anderen WG sind 404 und unsichtbar', async () => {
  const own = await expense();
  const theirs = input({ payerId: fremd!.id, participantIds: [fremd!.id] });
  await log.check(call(api, fremd!, 'put', own.url).send(theirs), 404, 'NICHT_GEFUNDEN');
  await log.check(call(api, fremd!, 'delete', own.url), 404, 'NICHT_GEFUNDEN');
  await log.check(post(fremd!, `${own.url}/restore`), 404, 'NICHT_GEFUNDEN');
  const page = await log.check(get(fremd!, '/api/expenses'), 200);
  expect(page.body.months).toEqual([]);
  const stats = await log.check(get(fremd!, '/api/expense-stats'), 200);
  expect(stats.body.totalCents).toBe(0);
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
