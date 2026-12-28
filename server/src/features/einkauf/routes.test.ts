/** HTTP-Tests für /api/shopping* (US-F6). */
import { apiApp, call, contractLog, operations, urlOf, type Person } from '../../test/apiApp.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['einkauf']);
const api = apiApp();
const [anna, ben, cleo] = api.household('Anna', 'Ben', 'Cleo');
const [fremd] = api.household('Fremd');
const solo = api.user('Solo');

const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);
const patch = (who: Person, url: string, body: object) => call(api, who, 'patch', url).send(body);
const list = async (who: Person) =>
  (await log.check(call(api, who, 'get', '/api/shopping'), 200)).body;
const cartIds = async (who: Person) =>
  ((await list(who)).items as { id: number; inCart: boolean }[])
    .filter((i) => i.inCart)
    .map((i) => i.id);
/** Kein async: `log.check` braucht die Anfrage selbst, nicht schon die Antwort. */
const checkout = (who: Person, amountCents: unknown, itemIds: unknown) =>
  post(who, '/api/shopping/checkout', { amountCents, itemIds });

async function item(name = 'Brot') {
  const res = await log.check(post(anna!, '/api/shopping/items', { name }), 201);
  return {
    id: res.body.id as number,
    url: `/api/shopping/items/${res.body.id as number}`,
  };
}

async function inCart(name?: string) {
  const own = await item(name);
  await log.check(patch(ben!, own.url, { inCart: true }), 200);
  return own;
}

genericCases(log, ['einkauf']);

it('AK-A-4f: ohne WG 409 KEINE_WG', async () => {
  for (const { method, template } of operations(['einkauf'])) {
    await log.check(call(api, solo, method, urlOf(template)), 409, 'KEINE_WG');
  }
});

it('AK-F6-1a, AK-F6-1b: hinzufügen trimmt, Menge darf leer sein oder fehlen', async () => {
  for (const quantity of [undefined, '', '   ']) {
    const body = { name: '  Milch\u0000 ', quantity };
    const res = await log.check(post(anna!, '/api/shopping/items', body), 201);
    expect(res.body).toMatchObject({
      name: 'Milch',
      quantity: '',
      inCart: false,
    });
  }
  const long = { name: '🥛'.repeat(40), quantity: '🥛'.repeat(12) };
  await log.check(post(anna!, '/api/shopping/items', long), 201);
  expect((await list(anna!)).suggestions).not.toContain('Milch');
});

it('AK-F6-1a: falsche Eingaben werden je Feld erklärt', async () => {
  const cases: [string, object][] = [
    ...[undefined, '', '  ', 'x'.repeat(41), 'x'.repeat(50_000), 5, null].map(
      (name): [string, object] => ['name', { name }],
    ),
    ...['x'.repeat(13), 'x'.repeat(50_000), 2, null].map((quantity): [string, object] => [
      'quantity',
      { name: 'Brot', quantity },
    ]),
  ];
  for (const [field, body] of cases) {
    const res = await log.check(
      post(anna!, '/api/shopping/items', body),
      400,
      'UNGUELTIGE_EINGABE',
    );
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
    expect(res.body.error.fields[field]).toContain('Zeichen');
  }
  const own = await item();
  for (const value of [undefined, 'true', 1, null]) {
    const res = await log.check(
      patch(anna!, own.url, { inCart: value }),
      400,
      'UNGUELTIGE_EINGABE',
    );
    expect(Object.keys(res.body.error.fields)).toEqual(['inCart']);
  }
});

it('AK-F6-1c, AK-F6-1d: in den Korb, entfernen, zurückholen', async () => {
  const own = await inCart();
  await log.check(call(api, ben!, 'delete', own.url), 200);
  await log.check(call(api, ben!, 'delete', own.url), 404, 'NICHT_GEFUNDEN');
  await log.check(patch(ben!, own.url, { inCart: false }), 404, 'NICHT_GEFUNDEN');
  await log.check(post(cleo!, `${own.url}/restore`), 403, 'NUR_URHEBER_ODER_ADMIN');
  await log.check(post(ben!, `${own.url}/restore`), 200);
  await log.check(post(ben!, `${own.url}/restore`), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
});

it('AK-F6-2a, AK-F6-2b, AK-F6-2c: abrechnen und zurücknehmen', async () => {
  for (const { id } of (await list(anna!)).items as { id: number }[]) {
    await call(api, anna!, 'delete', `/api/shopping/items/${id}`);
  }
  await log.check(checkout(anna!, 1000, []), 409, 'KORB_LEER');
  await inCart();
  const seen = await cartIds(anna!);
  for (const amount of [undefined, 0, -1, 1.5, '10', 10_000_001, 1e300]) {
    const res = await log.check(checkout(anna!, amount, seen), 400, 'UNGUELTIGE_EINGABE');
    expect(res.body.error.fields.amountCents).toContain('Betrag');
  }
  const tooMany = Array.from({ length: 5001 }, (_, i) => i + 1);
  for (const itemIds of [undefined, null, 'x', [0], [1.5], ['1'], [seen[0], seen[0]], tooMany]) {
    const res = await log.check(checkout(anna!, 1000, itemIds), 400, 'UNGUELTIGE_EINGABE');
    expect(Object.keys(res.body.error.fields)).toEqual(['itemIds']);
  }
  // 5000 große IDs passen noch unter die Grenze für die Anfragegröße: 409, nicht 413.
  const most = Array.from({ length: 5000 }, (_, i) => Number.MAX_SAFE_INTEGER - i);
  await log.check(checkout(anna!, 1000, most), 409, 'KORB_GEAENDERT');
  const done = await log.check(checkout(ben!, 1000, seen), 201);
  expect(done.body).toMatchObject({
    removedCount: 1,
    expense: { title: 'Einkauf: Brot' },
  });
  const url = `/api/shopping/checkouts/${done.body.checkoutId as number}/undo`;
  await log.check(post(cleo!, url), 403, 'NUR_URHEBER_ODER_ADMIN');
  await log.check(post(ben!, url), 204);
  await log.check(post(ben!, url), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
  expect((await list(anna!)).items).toMatchObject([{ name: 'Brot', inCart: true }]);
});

it('Q-SE-3: Artikel und Einkäufe einer anderen WG sind 404 und unsichtbar', async () => {
  const own = await inCart();
  await log.check(patch(fremd!, own.url, { inCart: false }), 404, 'NICHT_GEFUNDEN');
  await log.check(call(api, fremd!, 'delete', own.url), 404, 'NICHT_GEFUNDEN');
  await log.check(post(fremd!, `${own.url}/restore`), 404, 'NICHT_GEFUNDEN');
  const seen = await cartIds(anna!);
  await log.check(checkout(fremd!, 100, seen), 409, 'KORB_LEER');
  const done = await log.check(checkout(anna!, 100, seen), 201);
  const url = `/api/shopping/checkouts/${done.body.checkoutId as number}/undo`;
  await log.check(post(fremd!, url), 404, 'NICHT_GEFUNDEN');
  expect((await list(fremd!)).items).toEqual([]);
});

it('AK-F1-2a: die Übersicht zählt offene Artikel und zeigt höchstens 6', async () => {
  for (let i = 1; i <= 8; i += 1) await item(`Artikel ${i}`);
  await inCart('Im Korb');
  const res = await call(api, cleo!, 'get', '/api/overview');
  expect(res.body.shoppingOpenCount).toBe(8);
  expect(res.body.shoppingItems.map((i: { name: string }) => i.name)).toEqual(
    [8, 7, 6, 5, 4, 3].map((i) => `Artikel ${i}`),
  );
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
