/** HTTP-Tests für /api/settlement* (US-F5). */
import { apiApp, call, contractLog, operations, urlOf, type Person } from '../../test/apiApp.js';
import { genericCases } from '../../test/generic.js';

const log = contractLog(['aufteilung']);
const api = apiApp();
const [anna, ben, cleo, dora] = api.household('Anna', 'Ben', 'Cleo', 'Dora');
const [fremd] = api.household('Fremd');
const solo = api.user('Solo');

const post = (who: Person, url: string, body?: object) => call(api, who, 'post', url).send(body);
const settlement = async (who: Person) =>
  (await log.check(call(api, who, 'get', '/api/settlement'), 200)).body;
const pay = (who: Person, body: object) => post(who, '/api/settlement/payments', body);

/** Der Stand, den eine frisch geladene Anzeige mitschickt. */
const seen = async (who: Person) => (await settlement(who)).lastPaymentId as number | null;

/** Ben schuldet Anna 500. */
async function debt() {
  await post(anna!, '/api/expenses', {
    amountCents: 1000,
    category: 'other',
    date: '2026-12-20',
    payerId: anna!.id,
    participantIds: [anna!.id, ben!.id],
  });
  const lastPaymentId = await seen(anna!);
  return { fromUserId: ben!.id, toUserId: anna!.id, amountCents: 500, lastPaymentId };
}

genericCases(log, ['aufteilung']);

it('AK-A-4f: ohne WG 409 KEINE_WG', async () => {
  for (const { method, template } of operations(['aufteilung'])) {
    await log.check(call(api, solo, method, urlOf(template)), 409, 'KEINE_WG');
  }
});

it('AK-F5-2b, AK-F5-2c: nur Beteiligte und Admins zahlen, und nur einmal', async () => {
  const transfer = await debt();
  expect((await settlement(cleo!)).suggestions).toMatchObject([{ canPay: false }]);
  await log.check(pay(cleo!, transfer), 403, 'NICHT_BERECHTIGT');
  await log.check(pay(ben!, { ...transfer, amountCents: 499 }), 409, 'VORSCHLAG_VERALTET');
  await log.check(pay(ben!, transfer), 201);
  await log.check(pay(ben!, transfer), 409, 'VORSCHLAG_VERALTET');
  const fresh = { ...transfer, lastPaymentId: await seen(ben!) };
  await log.check(pay(ben!, fresh), 409, 'VORSCHLAG_VERALTET');
  expect((await settlement(ben!)).suggestions).toEqual([]);
});

it('AK-F5-2b: Empfängerin und Admin dürfen „Bezahlt“ eintragen', async () => {
  const [admin, b, c] = api.household('Admin', 'B', 'C');
  const expense = { amountCents: 900, category: 'other', date: '2026-12-20' };
  const ids = [admin!.id, b!.id, c!.id];
  await post(b!, '/api/expenses', {
    ...expense,
    payerId: b!.id,
    participantIds: ids,
  });
  const byAdmin = { fromUserId: c!.id, toUserId: b!.id, amountCents: 300, lastPaymentId: null };
  await log.check(pay(admin!, byAdmin), 201);
  const byReceiver = {
    fromUserId: admin!.id,
    toUserId: b!.id,
    amountCents: 300,
    lastPaymentId: await seen(b!),
  };
  await log.check(pay(b!, byReceiver), 201);
});

it('AK-F5-2d: rückgängig nur 10 Minuten, nur wer es getan hat oder ein Admin', async () => {
  const transfer = await debt();
  const created = await log.check(pay(ben!, transfer), 201);
  const url = `/api/settlement/payments/${created.body.payment.id as number}/undo`;
  await log.check(post(dora!, url), 403, 'NUR_URHEBER_ODER_ADMIN');
  await log.check(post(ben!, url), 204);
  await log.check(post(ben!, url), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
  // Nach „Rückgängig“ gilt wieder der Stand von vorher.
  const again = await log.check(pay(ben!, transfer), 201);
  api.clock.advance(11);
  const late = `/api/settlement/payments/${again.body.payment.id as number}/undo`;
  await log.check(post(anna!, late), 409, 'RUECKGAENGIG_NICHT_MOEGLICH');
});

it('Q-ZU-1: fehlende und falsche Werte werden je Feld abgelehnt', async () => {
  const good = { fromUserId: ben!.id, toUserId: anna!.id, amountCents: 500, lastPaymentId: 1 };
  for (const field of Object.keys(good)) {
    // `lastPaymentId` darf null sein (noch keine Zahlung), fehlen darf es nicht.
    const nothing = field === 'lastPaymentId' ? [] : [null];
    for (const value of [undefined, 0, -1, 1.5, 1e300, '5', ...nothing, [1]]) {
      const res = await log.check(
        pay(anna!, { ...good, [field]: value }),
        400,
        'UNGUELTIGE_EINGABE',
      );
      expect(Object.keys(res.body.error.fields)).toEqual([field]);
      expect(res.body.error.fields[field]).toContain('Lade die Seite neu');
    }
  }
});

it('Q-SE-3: Personen und Zahlungen einer anderen WG sind 404', async () => {
  const transfer = await debt();
  await log.check(pay(fremd!, transfer), 404, 'NICHT_GEFUNDEN');
  await log.check(pay(anna!, { ...transfer, fromUserId: fremd!.id }), 404, 'NICHT_GEFUNDEN');
  await log.check(pay(anna!, { ...transfer, toUserId: 999_999 }), 404, 'NICHT_GEFUNDEN');
  const created = await log.check(pay(ben!, transfer), 201);
  const url = `/api/settlement/payments/${created.body.payment.id as number}/undo`;
  await log.check(post(fremd!, url), 404, 'NICHT_GEFUNDEN');
  expect(await settlement(fremd!)).toMatchObject({
    suggestions: [],
    payments: [],
  });
});

it('AK-F5-1a: die Übersicht zeigt den eigenen Saldo', async () => {
  const overview = async (who: Person) => (await call(api, who, 'get', '/api/overview')).body;
  const before = (await overview(anna!)).balanceCents as number;
  await debt();
  expect((await overview(anna!)).balanceCents).toBe(before + 500);
  expect((await overview(fremd!)).balanceCents).toBe(0);
});

it('Q-KO-1: jeder im Vertrag genannte Status und Fehlercode kam vor', () => {
  expect(log.missing()).toEqual([]);
});
