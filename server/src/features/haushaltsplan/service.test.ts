import { contracted, failure, setup, TODAY } from '../../test/fixture.js';

function trio() {
  const t = setup();
  const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira') as [number, number, number];
  const find = (id: number) => t.plan.list(t.actor(anna)).tasks.find((x) => x.id === id)!;
  const complete = (by: number, taskId: number, dueDate = TODAY) =>
    t.plan.complete(t.actor(by), { taskId, dueDate });
  return { ...t, anna, jonas, mira, find, complete };
}

describe('Aufgabe anlegen und bearbeiten (US-F1-1)', () => {
  it('AK-F1-1a: ohne Person bekommt sie, wer am wenigsten hat', () => {
    const t = trio();
    const owners = [1, 2, 3, 4].map(() => contracted('Task', t.task(t.anna)).assignee.id);
    expect(owners).toEqual([t.anna, t.jonas, t.mira, t.anna]);
    t.away(t.jonas, '2027-01-10', '2027-01-10');
    expect(t.task(t.anna, undefined, '2027-01-10').assignee.id).toBe(t.mira);
  });

  it('AK-F1-1b: auch Abwesende wählbar (mit Hinweis), fremde Person 404', () => {
    const t = trio();
    t.away(t.jonas, TODAY, TODAY);
    const task = contracted('Task', t.task(t.anna, t.jonas));
    expect(task).toMatchObject({ assignee: { id: t.jonas }, assigneeAway: true });
    expect(failure(() => t.task(t.anna, t.addUser('Fremd')))).toEqual([404, 'NICHT_GEFUNDEN']);
  });

  it('AK-F1-1c: die Datenbank speichert nichts Ungültiges (Eingabeprüfung 400: API)', () => {
    const t = trio();
    const create = (patch: object) => () =>
      t.plan.create(t.actor(t.anna), {
        title: 'Bad',
        intervalDays: 7,
        dueDate: TODAY,
        ...patch,
      });
    for (const patch of [{ title: '' }, { title: 'x'.repeat(61) }, { intervalDays: 5 }]) {
      expect(create(patch)).toThrow(/CHECK/);
    }
    expect(create({ dueDate: 'morgen' })).toThrow(/CHECK/);
    expect(t.plan.list(t.actor(t.anna)).tasks).toEqual([]);
  });

  it('AK-F1-1d: Änderungen werden gespeichert, Personenwechsel lässt Angebote verfallen', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna);
    t.swap.offer(t.actor(t.anna), { taskId: task.id, toUserId: t.jonas });
    const patch = { taskId: task.id, title: 'Küche', intervalDays: 3, dueDate: '2027-01-02' };
    contracted('Task', t.plan.update(t.actor(t.jonas), patch));
    expect(t.swap.list(t.actor(t.anna)).outgoing).toHaveLength(1);
    const moved = t.plan.update(t.actor(t.jonas), { taskId: task.id, assigneeId: t.mira });
    expect(moved).toMatchObject({ title: 'Küche', intervalDays: 3, assignee: { id: t.mira } });
    expect(t.swap.list(t.actor(t.anna)).history[0]!.status).toBe('expired');
  });
});

describe('Aufgabe ändern: nur erlaubte Felder', () => {
  it('AK-F1-1d: id und wgId aus der Eingabe werden ignoriert (Q-SE-3)', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna);
    const other = t.task(t.anna, t.jonas);
    const input = { taskId: task.id, title: 'Neu', id: other.id, wgId: 999 };
    t.plan.update(t.actor(t.anna), input);
    expect(t.find(task.id).title).toBe('Neu');
    expect(t.find(other.id).title).toBe('Bad putzen');
  });
});

describe('Aufgaben ansehen (US-F1-2)', () => {
  it('AK-F1-2a: Liste mit Server-„heute“, nach Fälligkeit, pausierte zuletzt', () => {
    const t = trio();
    const later = t.task(t.anna, t.anna, '2027-01-03');
    const paused = t.task(t.anna, t.anna, '2026-12-01');
    const overdue = t.task(t.anna, t.anna, '2026-12-20');
    t.plan.update(t.actor(t.anna), { taskId: paused.id, paused: true });
    const list = contracted('TaskList', t.plan.list(t.actor(t.anna)));
    expect(list.today).toBe(TODAY);
    expect(list.tasks.map((x) => x.id)).toEqual([overdue.id, later.id, paused.id]);
  });

  it('AK-F1-2b: zählt meine Erledigungen von heute und den 6 Tagen davor', () => {
    const t = trio();
    const insert = t.db.prepare(
      `INSERT INTO completions (wg_id, title, user_id, done_on, created_at)
       VALUES (?, 'Bad', ?, ?, ?)`,
    );
    const { wgId } = t.actor(t.anna);
    for (const [user, day] of [
      [t.anna, TODAY],
      [t.anna, '2026-12-20'],
      [t.anna, '2026-12-19'],
      [t.jonas, TODAY],
    ] as const) {
      insert.run(wgId, user, day, `${day}T10:00:00.000Z`);
    }
    expect(t.plan.getStats(t.actor(t.anna)).doneLast7Days).toBe(2);
  });

  it('AK-F1-2c: die Zahl aller Aufgaben unterscheidet die beiden Leerzustände', () => {
    const t = trio();
    expect(t.plan.getStats(t.actor(t.anna)).wgTaskCount).toBe(0);
    t.task(t.anna, t.jonas);
    expect(t.plan.getStats(t.actor(t.anna)).wgTaskCount).toBe(1);
  });

  it('AK-F1-2d: liefert die letzten 5 Erledigungen, neueste zuerst', () => {
    const t = trio();
    const ids = [1, 2, 3, 4, 5, 6].map(() => t.complete(t.anna, t.task(t.anna, t.anna).id));
    const list = contracted(
      'CompletionList',
      t.plan.listCompletions(t.actor(t.anna), { limit: 5 }),
    );
    expect(list.completions.map((c) => c.id)).toEqual(
      ids
        .slice(1)
        .reverse()
        .map((x) => x.completion.id),
    );
  });
});

describe('Aufgabe erledigen (US-F1-3)', () => {
  it('AK-F1-3a: Eintrag entsteht, Fälligkeit heute + Intervall, nächste Person', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna, '2026-12-20');
    const result = contracted('TaskCompleted', t.complete(t.anna, task.id, '2026-12-20'));
    expect(result.completion).toMatchObject({
      title: 'Bad putzen',
      date: TODAY,
      person: { id: t.anna },
    });
    expect(result.task).toMatchObject({ dueDate: '2027-01-02', assignee: { id: t.jonas } });
    expect(result.undoUntil).toBe(new Date(t.clock.now().getTime() + 600_000).toISOString());
  });

  it('AK-F1-3b: Abwesende am neuen Fälligkeitstag werden übersprungen', () => {
    const t = trio();
    t.away(t.jonas, '2027-01-02', '2027-01-09');
    const task = t.task(t.anna, t.anna);
    expect(t.complete(t.anna, task.id).task.assignee.id).toBe(t.mira);
  });

  it('AK-F1-3c: fremde Aufgaben nicht abhaken, auch nicht als Admin', () => {
    const t = trio();
    const task = t.task(t.anna, t.jonas);
    for (const other of [t.anna, t.mira]) {
      expect(failure(() => t.complete(other, task.id))).toEqual([403, 'NICHT_ZUSTAENDIG']);
    }
  });

  it('AK-F1-3d: pausiert oder veraltete Fälligkeit 409, Doppeltipp rotiert nur einmal', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna);
    expect(failure(() => t.complete(t.anna, task.id, '2026-12-25'))).toEqual([
      409,
      'AUFGABE_VERAENDERT',
    ]);
    t.complete(t.anna, task.id);
    expect(failure(() => t.complete(t.anna, task.id))).toEqual([403, 'NICHT_ZUSTAENDIG']);
    expect(t.find(task.id).assignee.id).toBe(t.jonas);
    t.plan.update(t.actor(t.anna), { taskId: task.id, paused: true });
    expect(failure(() => t.complete(t.jonas, task.id, '2027-01-02'))).toEqual([
      409,
      'AUFGABE_PAUSIERT',
    ]);
  });

  it('AK-F1-3d: Ein-Personen-WG, der nächste Termin wird nicht mit abgehakt', () => {
    const t = setup();
    const [anna] = t.household('Anna') as [number];
    const task = t.task(anna, anna);
    const complete = (dueDate: string) => () =>
      t.plan.complete(t.actor(anna), { taskId: task.id, dueDate });
    complete(TODAY)();
    const changed = [409, 'AUFGABE_VERAENDERT'];
    expect(failure(complete(TODAY))).toEqual(changed);
    // Auch mit der neuen Fälligkeit: heute ist sie schon erledigt.
    expect(failure(complete('2027-01-02'))).toEqual(changed);
    expect(t.plan.listCompletions(t.actor(anna), { limit: 10 }).completions).toHaveLength(1);
    t.clock.set('2026-12-27T12:00:00.000Z');
    expect(complete('2027-01-02')).not.toThrow();
  });

  it('AK-F1-3e: Rückgängig stellt Fälligkeit, Person, Liste und Angebote wieder her', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna, '2026-12-24');
    const offer = t.swap.offer(t.actor(t.anna), { taskId: task.id, toUserId: t.mira });
    const done = t.complete(t.anna, task.id, '2026-12-24');
    t.clock.advance(10);
    const completionId = done.completion.id;
    const restored = t.plan.undoCompletion(t.actor(t.anna), { completionId });
    expect(contracted('Task', restored)).toMatchObject({
      dueDate: '2026-12-24',
      assignee: { id: t.anna },
    });
    expect(t.plan.listCompletions(t.actor(t.anna), { limit: 10 }).completions).toEqual([]);
    expect(t.swap.list(t.actor(t.anna)).outgoing.map((s) => s.id)).toEqual([offer.id]);
    expect(failure(() => t.plan.undoCompletion(t.actor(t.anna), { completionId }))).toEqual([
      409,
      'RUECKGAENGIG_NICHT_MOEGLICH',
    ]);
  });

  it('AK-F1-3e: nur Urheber oder Admin, nur 10 Minuten und nur unverändert', () => {
    const t = trio();
    const impossible = [409, 'RUECKGAENGIG_NICHT_MOEGLICH'];
    const undo = (by: number, completionId: number) => () =>
      t.plan.undoCompletion(t.actor(by), { completionId });
    const done = (by: number) => t.complete(by, t.task(t.anna, by).id).completion;

    const late = done(t.jonas);
    expect(failure(undo(t.mira, late.id))).toEqual([403, 'NUR_URHEBER_ODER_ADMIN']);
    t.clock.advance(11);
    expect(failure(undo(t.jonas, late.id))).toEqual(impossible);

    const edited = done(t.jonas);
    t.plan.update(t.actor(t.anna), { taskId: edited.taskId!, title: 'Neu' });
    expect(failure(undo(t.anna, edited.id))).toEqual(impossible);

    const gone = done(t.jonas);
    t.wg.leave(t.actor(t.jonas));
    expect(failure(undo(t.anna, gone.id))).toEqual(impossible);
    expect(failure(undo(t.anna, 9999))).toEqual([404, 'NICHT_GEFUNDEN']);
  });

  it('AK-F1-3e: ein verfallenes Angebot lebt nicht auf, wenn es nicht mehr passt', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna);
    const counter = t.task(t.anna, t.jonas);
    const input = { taskId: task.id, toUserId: t.jonas, counterTaskId: counter.id };
    t.swap.offer(t.actor(t.anna), input);
    const done = t.complete(t.anna, task.id);
    t.plan.update(t.actor(t.anna), { taskId: counter.id, assigneeId: t.mira });
    t.plan.undoCompletion(t.actor(t.anna), { completionId: done.completion.id });
    expect(t.swap.list(t.actor(t.anna)).outgoing).toEqual([]);
  });

  it('AK-F1-3e: Angebote, die nach dem Abhaken entstanden sind, verfallen beim Rückgängig (R5)', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna);
    const done = t.complete(t.anna, task.id);
    const later = t.swap.offer(t.actor(t.jonas), { taskId: task.id, toUserId: t.mira });
    t.plan.undoCompletion(t.actor(t.anna), { completionId: done.completion.id });
    expect(t.swap.list(t.actor(t.jonas)).outgoing).toEqual([]);
    expect(t.swap.list(t.actor(t.jonas)).history).toMatchObject([
      { id: later.id, status: 'expired' },
    ]);
  });

  it('AK-F1-3e: nach Austritt und Wiedereintritt lebt das Angebot nicht wieder auf (R5)', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna);
    t.swap.offer(t.actor(t.anna), { taskId: task.id, toUserId: t.mira });
    const done = t.complete(t.anna, task.id);
    const { inviteCode } = t.wg.get(t.actor(t.anna));
    t.wg.leave(t.actor(t.mira));
    t.wg.join({ userId: t.mira }, { code: inviteCode });
    t.plan.undoCompletion(t.actor(t.anna), { completionId: done.completion.id });
    expect(t.swap.list(t.actor(t.anna)).outgoing).toEqual([]);
  });

  it('AK-F1-3f (Server-Anteil): Abhaken ist ein Aufruf mit den Angaben aus der Liste', () => {
    const t = trio();
    t.task(t.anna, t.anna);
    const [task] = t.plan.list(t.actor(t.anna)).tasks;
    expect(() => t.complete(t.anna, task!.id, task!.dueDate)).not.toThrow();
  });
});

describe('WG-Plan und Pausieren (US-F1-4)', () => {
  it('AK-F1-4a: Intervall, Person, Fälligkeit und bis zu 3 folgende Personen', () => {
    const t = trio();
    const task = t.task(t.anna, t.jonas);
    expect(task.upcoming.map((p) => p.id)).toEqual([t.mira, t.anna]);
    expect(task).toMatchObject({ intervalDays: 7, dueDate: TODAY });
  });

  it('AK-F1-4b (Server-Anteil): die Liste liefert Person und „pausiert“ zum Filtern', () => {
    const t = trio();
    const task = t.task(t.anna, t.jonas);
    t.plan.update(t.actor(t.anna), { taskId: task.id, paused: true });
    expect(t.find(task.id)).toMatchObject({ paused: true, assignee: { id: t.jonas } });
  });

  it('AK-F1-4c: Pausieren lässt Angebote verfallen, Fortsetzen ändert nichts am Termin', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna, '2027-01-05');
    t.swap.offer(t.actor(t.anna), { taskId: task.id, toUserId: t.jonas });
    t.plan.update(t.actor(t.jonas), { taskId: task.id, paused: true });
    expect(t.swap.list(t.actor(t.anna)).history[0]!.status).toBe('expired');
    // Zählt bei der Zuteilung nicht: Anna hat weiterhin die wenigsten.
    expect(t.task(t.anna).assignee.id).toBe(t.anna);
    const resumed = t.plan.update(t.actor(t.jonas), { taskId: task.id, paused: false });
    expect(resumed).toMatchObject({ dueDate: '2027-01-05', assignee: { id: t.anna } });
  });
});

describe('Aufgabe löschen (US-F1-5)', () => {
  it('AK-F1-5a: Mitglieder dürfen nicht löschen', () => {
    const t = trio();
    const task = t.task(t.anna, t.jonas);
    expect(failure(() => t.plan.remove(t.actor(t.jonas), { taskId: task.id }))).toEqual([
      403,
      'NUR_ADMIN',
    ]);
  });

  it('AK-F1-5b: Aufgabe weg, Angebote verfallen, Erledigt-Eintrag behält den Titel', () => {
    const t = trio();
    const task = t.task(t.anna, t.anna);
    t.complete(t.anna, task.id);
    t.swap.offer(t.actor(t.jonas), { taskId: task.id, toUserId: t.mira });
    contracted('UndoWindow', t.plan.remove(t.actor(t.anna), { taskId: task.id }));
    expect(t.plan.list(t.actor(t.anna)).tasks).toEqual([]);
    const { completions } = contracted(
      'CompletionList',
      t.plan.listCompletions(t.actor(t.anna), { limit: 10 }),
    );
    expect(completions).toMatchObject([{ title: 'Bad putzen', taskId: null }]);
    const swaps = contracted('SwapList', t.swap.list(t.actor(t.jonas)));
    expect(swaps.history).toMatchObject([{ status: 'expired', task: { id: task.id } }]);
  });

  it('AK-F1-5c: Rückgängig bringt alle Werte zurück, einmal und 10 Minuten lang', () => {
    const t = trio();
    const task = t.task(t.anna, t.jonas, '2027-01-07', 14);
    const restore = () => t.plan.restore(t.actor(t.anna), { taskId: task.id });
    expect(failure(restore)).toEqual([404, 'NICHT_GEFUNDEN']);
    t.plan.remove(t.actor(t.anna), { taskId: task.id });
    expect(failure(() => t.plan.restore(t.actor(t.mira), { taskId: task.id }))).toEqual([
      403,
      'NUR_URHEBER_ODER_ADMIN',
    ]);
    expect(contracted('Task', restore())).toEqual(task);
    expect(failure(restore)).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
    t.plan.remove(t.actor(t.anna), { taskId: task.id });
    t.clock.advance(11);
    expect(failure(restore)).toEqual([409, 'RUECKGAENGIG_NICHT_MOEGLICH']);
  });

  it('AK-F1-5c: ist die Person inzwischen weg, wird neu zugeteilt', () => {
    const t = trio();
    const task = t.task(t.anna, t.jonas);
    t.plan.remove(t.actor(t.anna), { taskId: task.id });
    t.wg.leave(t.actor(t.jonas));
    expect(t.plan.restore(t.actor(t.anna), { taskId: task.id }).assignee.id).toBe(t.anna);
  });
});
