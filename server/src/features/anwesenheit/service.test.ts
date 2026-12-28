import { contracted, failure, setup, TODAY } from '../../test/fixture.js';
import { AppError } from '../../lib/errors.js';

/** Anna ist Admin; Jonas und Mira sind Mitglieder. */
function trio() {
  const t = setup();
  const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira') as [number, number, number];
  const owner = (taskId: number) =>
    t.plan.list(t.actor(anna)).tasks.find((x) => x.id === taskId)!.assignee.id;
  const enter = (by: number, from: string, to: string, userId?: number, reason?: string) =>
    t.absence.create(t.actor(by), {
      from,
      to,
      ...(userId !== undefined && { userId }),
      ...(reason !== undefined && { reason }),
    });
  const listed = (by: number) => t.absence.list(t.actor(by)).absences;
  return { ...t, anna, jonas, mira, owner, enter, listed };
}

function fieldsOf(call: () => unknown): string[] {
  try {
    call();
  } catch (error) {
    if (error instanceof AppError) return Object.keys(error.fields ?? {});
    throw error;
  }
  return [];
}

describe('Abwesenheit eintragen (US-F7-1)', () => {
  it('AK-F7-1a: ist für die ganze WG sichtbar, ohne Grund „Abwesend“', () => {
    const t = trio();
    const created = contracted('AbsenceCreated', t.enter(t.jonas, TODAY, '2027-01-02'));
    expect(created).toMatchObject({
      reassignedCount: 0,
      absence: { from: TODAY, to: '2027-01-02', reason: 'Abwesend', canDelete: true },
    });
    const list = contracted('AbsenceList', t.absence.list(t.actor(t.mira)));
    expect(list.today).toBe(TODAY);
    expect(list.absences).toMatchObject([{ person: { id: t.jonas }, canDelete: false }]);
    expect(t.listed(t.anna)[0]!.canDelete).toBe(true);
  });

  it('AK-F7-1a: der Grund wird getrimmt, höchstens 40 Zeichen', () => {
    const t = trio();
    const reason = `  ${'ü'.repeat(40)}  `;
    expect(t.enter(t.anna, TODAY, TODAY, undefined, reason).absence.reason).toBe('ü'.repeat(40));
    expect(t.enter(t.anna, TODAY, TODAY, undefined, '   ').absence.reason).toBe('Abwesend');
    for (const long of ['x'.repeat(41), ' '.repeat(10_000)]) {
      expect(fieldsOf(() => t.enter(t.anna, TODAY, TODAY, undefined, long))).toEqual(['reason']);
    }
  });

  it('AK-F7-1a: Grenztage, 366 Tage gehen, 367 und Ende vor Beginn nicht (400)', () => {
    const t = trio();
    t.enter(t.anna, '2027-01-01', '2027-01-01');
    t.enter(t.anna, '2027-01-01', '2028-01-01');
    expect(fieldsOf(() => t.enter(t.anna, '2027-01-01', '2028-01-02'))).toEqual(['to']);
    expect(fieldsOf(() => t.enter(t.anna, '2027-01-02', '2027-01-01'))).toEqual(['to']);
    expect(fieldsOf(() => t.enter(t.anna, '2027-02-30', '2027-03-01'))).toEqual(['from']);
    expect(fieldsOf(() => t.enter(t.anna, '2027-03-01', 'morgen'))).toEqual(['to']);
    expect(failure(() => t.enter(t.anna, '2027-01-02', '2027-01-01'))).toEqual([
      400,
      'UNGUELTIGE_EINGABE',
    ]);
    expect(t.listed(t.anna)).toHaveLength(2);
  });

  it('AK-F7-1b: für andere nur Admins (403), Unbekannte und Fremde 404', () => {
    const t = trio();
    expect(failure(() => t.enter(t.jonas, TODAY, TODAY, t.mira))).toEqual([
      403,
      'NICHT_BERECHTIGT',
    ]);
    const [other] = t.household('Fremd') as [number];
    for (const by of [t.jonas, t.anna]) {
      expect(failure(() => t.enter(by, TODAY, TODAY, other))).toEqual([404, 'NICHT_GEFUNDEN']);
    }
    expect(t.listed(t.anna)).toEqual([]);
    expect(t.enter(t.anna, TODAY, TODAY, t.mira).absence.person.id).toBe(t.mira);
  });

  it('AK-F7-1d: nur laufende und künftige, nach Beginn', () => {
    const t = trio();
    t.enter(t.anna, '2026-12-20', '2026-12-25');
    const later = t.enter(t.anna, '2027-01-05', '2027-01-06').absence;
    const endsToday = t.enter(t.jonas, '2026-12-20', TODAY).absence;
    expect(t.listed(t.anna).map((a) => a.id)).toEqual([endsToday.id, later.id]);
  });
});

describe('Aufgaben bei Abwesenheit (US-F7-2, R3)', () => {
  it('AK-F7-2a: Fälligkeiten im Zeitraum samt Grenztagen wandern, in der Reihenfolge des Anlegens', () => {
    const t = trio();
    const last = t.task(t.anna, t.anna, '2027-01-03');
    const first = t.task(t.anna, t.anna, '2026-12-28');
    const middle = t.task(t.anna, t.anna, '2026-12-30');
    t.task(t.anna, t.jonas, '2027-02-01');
    const created = t.enter(t.anna, '2026-12-28', '2027-01-03');
    expect(created.reassignedCount).toBe(3);
    // Mira hat nichts: erst sie, dann Gleichstand (Jonas früher), dann wieder Mira.
    expect([last.id, first.id, middle.id].map(t.owner)).toEqual([t.mira, t.jonas, t.mira]);
  });

  it('AK-F7-2b: außerhalb des Zeitraums und pausierte bleiben', () => {
    const t = trio();
    const before = t.task(t.anna, t.anna, '2026-12-27');
    const after = t.task(t.anna, t.anna, '2027-01-04');
    const paused = t.task(t.anna, t.anna, '2026-12-30');
    t.plan.update(t.actor(t.anna), { taskId: paused.id, paused: true });
    expect(t.enter(t.anna, '2026-12-28', '2027-01-03').reassignedCount).toBe(0);
    expect([before.id, after.id, paused.id].map(t.owner)).toEqual([t.anna, t.anna, t.anna]);
  });

  it('AK-F7-2c: wer heute weg ist, bekommt keine überfällige Aufgabe', () => {
    const t = trio();
    const overdue = t.task(t.anna, t.anna, '2026-12-24');
    t.away(t.jonas, TODAY, TODAY);
    expect(t.enter(t.anna, '2026-12-20', TODAY).reassignedCount).toBe(1);
    expect(t.owner(overdue.id)).toBe(t.mira);
    expect(t.task(t.jonas, undefined, '2026-12-01').assignee.id).toBe(t.mira);
  });

  it('AK-F7-2c: sind alle anderen auch weg, gilt R2 für alle übrigen; allein bleibt alles', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna, '2026-12-30');
    t.task(t.anna, t.jonas, '2027-03-01');
    t.enter(t.jonas, '2026-12-30', '2026-12-30');
    t.enter(t.mira, '2026-12-30', '2026-12-30');
    expect(t.enter(t.anna, '2026-12-30', '2026-12-30').reassignedCount).toBe(1);
    expect(t.owner(task.id)).toBe(t.mira);

    const alone = setup();
    const [solo] = alone.household('Solo') as [number];
    alone.task(solo, solo, TODAY);
    const input = { from: TODAY, to: TODAY };
    expect(alone.absence.create(alone.actor(solo), input).reassignedCount).toBe(0);
  });

  it('AK-F7-2d: überlappende Zeiträume wirken als Vereinigung', () => {
    const t = trio();
    t.enter(t.jonas, '2026-12-28', '2026-12-31');
    t.enter(t.jonas, '2026-12-30', '2027-01-05');
    // Jonas ist an jedem Tag der Vereinigung weg.
    for (const day of ['2026-12-28', '2026-12-31', '2027-01-05']) {
      expect(t.task(t.anna, undefined, day).assignee.id).not.toBe(t.jonas);
    }
    // Liegt Anna schon weg, gilt R3 trotzdem für die Aufgaben im neuen Zeitraum.
    t.enter(t.anna, '2027-02-01', '2027-02-10');
    const mine = t.task(t.anna, t.anna, '2027-02-05');
    expect(t.enter(t.anna, '2027-02-04', '2027-02-06').reassignedCount).toBe(1);
    expect(t.owner(mine.id)).not.toBe(t.anna);
  });

  it('AK-F7-2a: offene Tausch-Angebote und Duelle der verschobenen Aufgabe verfallen (R5)', () => {
    const t = trio();
    const moved = t.task(t.anna, t.anna, '2026-12-30');
    const kept = t.task(t.anna, t.anna, '2027-03-01');
    const offer = (taskId: number) =>
      t.swap.offer(t.actor(t.anna), { taskId, toUserId: t.jonas }).id;
    const gone = offer(moved.id);
    const stays = offer(kept.id);
    const duel = t.duel.challenge(t.actor(t.anna), {
      opponentId: t.mira,
      stakeTaskId: moved.id,
      moves: ['rock', 'rock', 'rock'],
    });
    t.enter(t.anna, '2026-12-30', '2026-12-30');
    expect(t.swap.list(t.actor(t.anna)).outgoing.map((s) => s.id)).toEqual([stays]);
    const { history } = t.duel.list(t.actor(t.anna));
    expect(history).toMatchObject([{ id: duel.id, status: 'expired' }]);
    expect(failure(() => t.swap.accept(t.actor(t.jonas), { swapId: gone }))).toEqual([
      409,
      'ANGEBOT_NICHT_OFFEN',
    ]);
  });
});

describe('Abwesenheit löschen und wiederherstellen (R10)', () => {
  function entered() {
    const t = trio();
    const stake = t.task(t.anna, t.jonas, '2026-12-30');
    const { absence } = t.enter(t.jonas, '2026-12-28', '2027-01-03');
    const remove = (by: number) => t.absence.remove(t.actor(by), { absenceId: absence.id });
    const restore = (by: number) => t.absence.restore(t.actor(by), { absenceId: absence.id });
    return { ...t, stake, absence, remove, restore };
  }

  it('AK-F7-1c: betroffene Person oder Admin, sonst 403; Aufgaben bleiben verteilt', () => {
    const t = entered();
    expect(failure(() => t.remove(t.mira))).toEqual([403, 'NICHT_BERECHTIGT']);
    const owner = t.owner(t.stake.id);
    expect(contracted('UndoWindow', t.remove(t.anna)).undoUntil).toBe('2026-12-26T12:12:00.000Z');
    expect(t.listed(t.anna)).toEqual([]);
    expect(t.owner(t.stake.id)).toBe(owner);
    expect(failure(() => t.remove(t.anna))).toEqual([404, 'NICHT_GEFUNDEN']);
  });

  it('AK-F7-1c: Fremde WG kann weder löschen noch wiederherstellen (Q-SE-3)', () => {
    const t = entered();
    const [other] = t.household('Fremd') as [number];
    expect(failure(() => t.remove(other))).toEqual([404, 'NICHT_GEFUNDEN']);
    t.remove(t.jonas);
    expect(failure(() => t.restore(other))).toEqual([404, 'NICHT_GEFUNDEN']);
  });

  it('AK-F7-1c: Rückgängig durch wen gelöscht hat oder Admin, 10 Minuten lang', () => {
    const t = entered();
    expect(failure(() => t.restore(t.jonas))).toEqual([404, 'NICHT_GEFUNDEN']);
    t.remove(t.jonas);
    expect(failure(() => t.restore(t.mira))).toEqual([403, 'NUR_URHEBER_ODER_ADMIN']);
    t.clock.advance(10);
    expect(contracted('Absence', t.restore(t.anna))).toMatchObject({ id: t.absence.id });
    expect(failure(() => t.restore(t.jonas))).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
    t.remove(t.jonas);
    t.clock.advance(10.02);
    expect(failure(() => t.restore(t.jonas))).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
  });

  it('AK-F7-2c: Wiederherstellen verteilt erneut, was inzwischen dazugekommen ist', () => {
    const t = entered();
    t.remove(t.jonas);
    const meanwhile = t.task(t.anna, t.jonas, '2026-12-29');
    t.swap.offer(t.actor(t.jonas), { taskId: meanwhile.id, toUserId: t.mira });
    t.restore(t.jonas);
    expect(t.owner(meanwhile.id)).not.toBe(t.jonas);
    expect(t.swap.list(t.actor(t.jonas)).outgoing).toEqual([]);
  });

  it('AK-F7-1c: ist die Person nicht mehr in der WG, geht Rückgängig nicht (409)', () => {
    const t = entered();
    t.remove(t.anna);
    t.wg.leave(t.actor(t.jonas));
    expect(failure(() => t.restore(t.anna))).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
    expect(t.db.prepare('SELECT COUNT(*) FROM absences').pluck().get()).toBe(0);
  });
});
