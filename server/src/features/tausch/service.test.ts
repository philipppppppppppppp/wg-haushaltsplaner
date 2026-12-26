import { contracted, failure, setup, TODAY } from '../../test/fixture.js';

function pair() {
  const t = setup();
  const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira') as [number, number, number];
  const mine = t.task(anna, anna, '2027-01-02');
  const theirs = t.task(anna, jonas, '2027-01-04');
  const offer = (patch: object = {}) =>
    t.swap.offer(t.actor(anna), { taskId: mine.id, toUserId: jonas, ...patch });
  const owner = (taskId: number) =>
    t.plan.list(t.actor(anna)).tasks.find((x) => x.id === taskId)!.assignee.id;
  return { ...t, anna, jonas, mira, mine, theirs, offer, owner };
}

describe('Tausch anbieten (US-F2-1)', () => {
  it('AK-F2-1a: offenes Angebot mit oder ohne Gegenaufgabe, Plan unverändert', () => {
    const t = pair();
    const plain = contracted('Swap', t.offer());
    const withCounter = contracted('Swap', t.offer({ counterTaskId: t.theirs.id }));
    expect(plain).toMatchObject({ status: 'open', counterTask: null, resolvedAt: null });
    expect(withCounter.counterTask!.id).toBe(t.theirs.id);
    expect(contracted('SwapList', t.swap.list(t.actor(t.anna))).outgoing).toHaveLength(2);
    expect(contracted('SwapList', t.swap.list(t.actor(t.jonas))).incoming).toHaveLength(2);
    expect([t.owner(t.mine.id), t.owner(t.theirs.id)]).toEqual([t.anna, t.jonas]);
  });

  it('AK-F2-1b: fremd, pausiert, falsche Gegenaufgabe oder an mich selbst', () => {
    const t = pair();
    expect(failure(() => t.offer({ taskId: t.theirs.id }))).toEqual([409, 'NICHT_DEINE_AUFGABE']);
    expect(failure(() => t.offer({ toUserId: t.mira, counterTaskId: t.theirs.id }))).toEqual([
      409,
      'GEGENAUFGABE_PASST_NICHT',
    ]);
    expect(failure(() => t.offer({ toUserId: t.anna }))).toEqual([400, 'UNGUELTIGE_EINGABE']);
    t.plan.update(t.actor(t.anna), { taskId: t.theirs.id, paused: true });
    expect(failure(() => t.offer({ counterTaskId: t.theirs.id }))).toEqual([
      409,
      'GEGENAUFGABE_PASST_NICHT',
    ]);
    t.plan.update(t.actor(t.anna), { taskId: t.mine.id, paused: true });
    expect(failure(() => t.offer())).toEqual([409, 'AUFGABE_PAUSIERT']);
    expect(t.swap.list(t.actor(t.anna)).outgoing).toEqual([]);
  });

  it('AK-F2-1c: nie an Abwesende, weder heute noch am Fälligkeitstag', () => {
    const t = pair();
    t.away(t.jonas, '2027-01-02', '2027-01-02');
    expect(() => t.offer()).toThrow('Jonas ist gerade weg.');
    expect(failure(() => t.offer())).toEqual([409, 'PERSON_ABWESEND']);
    t.away(t.mira, TODAY, TODAY);
    expect(failure(() => t.offer({ toUserId: t.mira }))).toEqual([409, 'PERSON_ABWESEND']);
  });

  it('AK-F2-1c: auch ich darf für die Gegenaufgabe nicht weg sein', () => {
    const t = pair();
    t.away(t.anna, '2027-01-04', '2027-01-04');
    expect(() => t.offer({ counterTaskId: t.theirs.id })).toThrow('Anna ist gerade weg.');
    expect(() => t.offer()).not.toThrow();
  });

  it('AK-F2-1d (Server-Anteil): allein oder ohne eigene Aufgabe entsteht nichts', () => {
    const t = setup();
    const [anna] = t.household('Anna') as [number];
    const actor = t.actor(anna);
    expect(failure(() => t.swap.offer(actor, { taskId: 1, toUserId: anna + 1 }))).toEqual([
      404,
      'NICHT_GEFUNDEN',
    ]);
    expect(t.plan.list(actor).tasks).toEqual([]);
  });
});

describe('Annehmen, ablehnen, zurückziehen (US-F2-2)', () => {
  it('AK-F2-2a: Aufgaben wechseln, Fälligkeiten bleiben, andere Angebote verfallen', () => {
    const t = pair();
    const other = t.offer({ toUserId: t.mira });
    const offer = t.offer({ counterTaskId: t.theirs.id });
    const accepted = contracted('Swap', t.swap.accept(t.actor(t.jonas), { swapId: offer.id }));
    expect(accepted.status).toBe('accepted');
    expect([t.owner(t.mine.id), t.owner(t.theirs.id)]).toEqual([t.jonas, t.anna]);
    expect(t.plan.list(t.actor(t.anna)).tasks.map((x) => x.dueDate)).toEqual([
      '2027-01-02',
      '2027-01-04',
    ]);
    const history = t.swap.list(t.actor(t.anna)).history;
    expect(history.find((s) => s.id === other.id)!.status).toBe('expired');
  });

  it('AK-F2-2b: ablehnen und zurückziehen lassen den Plan unverändert', () => {
    const t = pair();
    const first = t.offer();
    const second = t.offer();
    const declined = contracted('Swap', t.swap.decline(t.actor(t.jonas), { swapId: first.id }));
    const withdrawn = contracted('Swap', t.swap.withdraw(t.actor(t.anna), { swapId: second.id }));
    expect([declined.status, withdrawn.status]).toEqual(['declined', 'withdrawn']);
    expect(t.owner(t.mine.id)).toBe(t.anna);
  });

  it('AK-F2-2c: nur die betroffene Seite, auch Admins nicht', () => {
    const t = pair();
    const fromJonas = t.swap.offer(t.actor(t.jonas), { taskId: t.theirs.id, toUserId: t.mira });
    const forbidden = [403, 'NICHT_BERECHTIGT'];
    const swapId = fromJonas.id;
    // Anna ist Admin.
    expect(failure(() => t.swap.accept(t.actor(t.anna), { swapId }))).toEqual(forbidden);
    expect(failure(() => t.swap.decline(t.actor(t.anna), { swapId }))).toEqual(forbidden);
    expect(failure(() => t.swap.withdraw(t.actor(t.anna), { swapId }))).toEqual(forbidden);
    expect(failure(() => t.swap.accept(t.actor(t.jonas), { swapId }))).toEqual(forbidden);
    expect(failure(() => t.swap.withdraw(t.actor(t.mira), { swapId }))).toEqual(forbidden);
  });

  it('AK-F2-2d: nicht mehr offen ergibt 409, auch beim Doppeltipp', () => {
    const t = pair();
    const { id: swapId } = t.offer({ counterTaskId: t.theirs.id });
    t.swap.accept(t.actor(t.jonas), { swapId });
    const closed = [409, 'ANGEBOT_NICHT_OFFEN'];
    expect(failure(() => t.swap.accept(t.actor(t.jonas), { swapId }))).toEqual(closed);
    expect(failure(() => t.swap.decline(t.actor(t.jonas), { swapId }))).toEqual(closed);
    expect(failure(() => t.swap.withdraw(t.actor(t.anna), { swapId }))).toEqual(closed);
    expect(t.owner(t.mine.id)).toBe(t.jonas);
  });

  it('AK-F2-2e: inzwischen abwesend ergibt 409, das Angebot bleibt offen', () => {
    const t = pair();
    const { id: swapId } = t.offer();
    t.away(t.jonas, TODAY, TODAY);
    expect(failure(() => t.swap.accept(t.actor(t.jonas), { swapId }))).toEqual([
      409,
      'PERSON_ABWESEND',
    ]);
    expect(t.swap.list(t.actor(t.jonas)).incoming.map((s) => s.id)).toEqual([swapId]);
    expect(t.owner(t.mine.id)).toBe(t.anna);
  });

  it('AK-F2-2f: „Für dich“, „Von dir“ und die letzten 10 abgeschlossenen der WG', () => {
    const t = pair();
    const closed = Array.from({ length: 12 }, () => {
      const { id } = t.offer();
      t.clock.advance(1);
      return t.swap.decline(t.actor(t.jonas), { swapId: id }).id;
    });
    const open = t.offer();
    const list = contracted('SwapList', t.swap.list(t.actor(t.mira)));
    expect(list.history.map((s) => s.id)).toEqual(closed.slice(2).reverse());
    expect([list.incoming, list.outgoing]).toEqual([[], []]);
    expect(t.swap.list(t.actor(t.jonas)).incoming.map((s) => s.id)).toEqual([open.id]);
  });
});
