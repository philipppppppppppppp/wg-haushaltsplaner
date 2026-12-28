/**
 * Integrationstest M4 auf Service-Ebene: Abwesenheit wirkt auf Plan, Tausch und Duell,
 * Kontolöschung auf Kosten und Anmeldung.
 */
import { createAuthService } from '../features/auth/service.js';
import { contracted, failure, setup, TODAY } from './fixture.js';

const PASSWORD = 'geheime-kastanie-7';

it('AK-F7-2c: eine Abwesenheit wirkt auf Rotation, Zuteilung, Tausch und Duell', () => {
  const t = setup();
  const [anna, ben, cem] = t.household('Anna', 'Ben', 'Cem') as [number, number, number];
  const mine = t.task(anna, anna, TODAY, 7);
  const bens = t.task(anna, ben, TODAY);
  const cems = t.task(anna, cem, '2027-02-01');
  const { reassignedCount } = t.absence.create(t.actor(ben), { from: TODAY, to: '2027-01-05' });
  expect(reassignedCount).toBe(1);

  // Plan: Die Aufgabe ist weg von Ben, Rotation und neue Aufgaben überspringen ihn.
  const owner = (id: number) =>
    t.plan.list(t.actor(anna)).tasks.find((x) => x.id === id)!.assignee.id;
  expect(owner(bens.id)).not.toBe(ben);
  expect(t.plan.complete(t.actor(anna), { taskId: mine.id, dueDate: TODAY }).task).toMatchObject({
    assignee: { id: cem },
  });
  expect(t.task(anna, undefined, '2027-01-04').assignee.id).not.toBe(ben);

  // Tausch und Duell: Ben kann nichts bekommen.
  expect(failure(() => t.swap.offer(t.actor(cem), { taskId: cems.id, toUserId: ben }))).toEqual([
    409,
    'PERSON_ABWESEND',
  ]);
  const challenge = () =>
    t.duel.challenge(t.actor(cem), {
      opponentId: ben,
      stakeTaskId: cems.id,
      moves: ['rock', 'rock', 'rock'],
    });
  expect(failure(challenge)).toEqual([409, 'PERSON_ABWESEND']);
  expect(t.wg.get(t.actor(anna)).members.find((m) => m.id === ben)!.away).toBe(true);
});

it('AK-D-2a, AK-D-2c: nach dem Löschen geht keine Anmeldung, die E-Mail ist wieder frei', async () => {
  const t = setup();
  const auth = createAuthService(t.db, { ...t.clock, googleClientIds: [], appleClientIds: [] });
  const ctx = { client: 'web' as const };
  const account = { email: 'nora@wg.local', password: PASSWORD };
  const nora = await auth.register({ name: 'Nora', ...account }, ctx);
  const userId = nora.user.id;
  t.wg.create({ userId }, { name: 'WG Testweg 2' });
  const other = t.addUser('Olaf');
  t.wg.join({ userId: other }, { code: t.wg.get(t.actor(userId)).inviteCode });
  t.cost.create(t.actor(userId), {
    amountCents: 1001,
    category: 'groceries',
    date: TODAY,
    payerId: userId,
    participantIds: [userId, other],
  });

  await t.privacy.deleteAccount({ userId }, { password: PASSWORD });
  await expect(auth.login(account, ctx)).rejects.toMatchObject({ status: 401 });
  expect(failure(() => auth.getMe({ userId }))).toEqual([401, 'NICHT_ANGEMELDET']);
  const settlement = contracted('Settlement', t.settlement.get(t.actor(other)));
  expect(settlement.balances.map((b) => [b.person.name, b.balanceCents])).toEqual([
    ['Ehemaliges Mitglied', 500],
    ['Olaf', -500],
  ]);
  const again = await auth.register({ name: 'Nora', ...account }, ctx);
  expect(again.user.id).not.toBe(userId);
});
