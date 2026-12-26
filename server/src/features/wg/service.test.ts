import { findMembership } from '../../domain/members.js';
import { contracted, failure, setup, TODAY } from '../../test/fixture.js';
import { codePrefix, generateInviteCode } from './inviteCode.js';
import { createWgService } from './service.js';

describe('WG gründen und beitreten (US-A-4)', () => {
  it('AK-A-4a: wer gründet, ist Admin, die WG ist leer und hat einen Code', () => {
    const t = setup();
    const anna = t.addUser('Anna');
    const created = contracted('Wg', t.wg.create({ userId: anna }, { name: 'WG Kastanienallee' }));
    expect(created.members).toMatchObject([{ id: anna, role: 'admin', away: false }]);
    expect(created.inviteCode).toMatch(/^KASTANIE-/);
    expect(t.plan.list(t.actor(anna)).tasks).toEqual([]);
    expect(findMembership(t.db, anna)).toEqual({ wgId: created.id, role: 'admin' });
  });

  it('AK-A-4b: Code NAME-XXXXXX ohne verwechselbare Zeichen', () => {
    expect(codePrefix('WG Käfer-Höhle 12')).toBe('KAFERHOH');
    expect(codePrefix('WG 12')).toBe('WG');
    for (let i = 0; i < 50; i += 1) {
      expect(generateInviteCode('Nest')).toMatch(/^NEST-[A-HJ-NP-Z2-9]{6}$/);
    }
  });

  it('AK-A-4b: bei einer Kollision wird neu gewürfelt', () => {
    const t = setup();
    const draws = [...Array(12).fill(0), ...Array(6).fill(1)];
    const service = createWgService(t.db, { now: t.clock.now, randomInt: () => draws.shift()! });
    const first = service.create({ userId: t.addUser('Anna') }, { name: 'Nest' });
    const second = service.create({ userId: t.addUser('Jonas') }, { name: 'Nest' });
    expect([first.inviteCode, second.inviteCode]).toEqual(['NEST-AAAAAA', 'NEST-BBBBBB']);
  });

  it('AK-A-4c: beitreten mit Code, Groß/Klein und Leerzeichen egal', () => {
    const t = setup();
    const anna = t.addUser('Anna');
    const jonas = t.addUser('Jonas');
    const { inviteCode } = t.wg.create({ userId: anna }, { name: 'Nest' });
    const joined = t.wg.join({ userId: jonas }, { code: `  ${inviteCode.toLowerCase()} ` });
    contracted('Wg', joined);
    expect(joined.members.map((m) => [m.id, m.role])).toEqual([
      [anna, 'admin'],
      [jonas, 'member'],
    ]);
    // Gleiche Standardfarbe: die zweite Person bekommt eine eigene.
    expect(new Set(joined.members.map((m) => m.color)).size).toBe(2);
  });

  it('AK-A-4d: unbekannter oder alter Code ergibt 404 (429 kommt vom Rate-Limit, SEC)', () => {
    const t = setup();
    const [anna] = t.household('Anna');
    const old = t.wg.get(t.actor(anna!)).inviteCode;
    contracted('InviteCode', t.wg.renewCode(t.actor(anna!)));
    const user = { userId: t.addUser('Jonas') };
    expect(failure(() => t.wg.join(user, { code: old }))).toEqual([404, 'CODE_UNBEKANNT']);
    expect(failure(() => t.wg.join(user, { code: 'NEST-XXXXXX' }))).toEqual([
      404,
      'CODE_UNBEKANNT',
    ]);
  });

  it('AK-A-4e: wer in einer WG ist, kann weder gründen noch beitreten', () => {
    const t = setup();
    const [anna] = t.household('Anna');
    const user = { userId: anna! };
    const { inviteCode } = t.wg.get(t.actor(anna!));
    expect(failure(() => t.wg.create(user, { name: 'Zwei' }))).toEqual([409, 'BEREITS_IN_WG']);
    expect(failure(() => t.wg.join(user, { code: inviteCode }))).toEqual([409, 'BEREITS_IN_WG']);
  });

  it('AK-A-4f: ohne WG gibt es keine Mitgliedschaft (409 KEINE_WG setzt die Middleware)', () => {
    const t = setup();
    expect(findMembership(t.db, t.addUser('Anna'))).toBeNull();
  });

  it('AK-A-4g: fremde WG ergibt überall 404 und nichts ändert sich', () => {
    const t = setup();
    const [anna, jonas] = t.household('Anna', 'Jonas');
    const [eva, finn] = t.household('Eva', 'Finn');
    const task = t.task(anna!, anna);
    const own = t.task(eva!, eva);
    const done = t.plan.complete(t.actor(anna!), { taskId: task.id, dueDate: TODAY });
    const offer = t.swap.offer(t.actor(jonas!), {
      taskId: task.id,
      toUserId: anna!,
    });
    const before = t.db.serialize();
    const other = t.actor(eva!);
    const taskId = task.id;
    const calls = [
      () => t.plan.update(other, { taskId, title: 'Fremd' }),
      () => t.plan.remove(other, { taskId }),
      () => t.plan.restore(other, { taskId }),
      () => t.plan.complete(other, { taskId, dueDate: TODAY }),
      () => t.plan.undoCompletion(other, { completionId: done.completion.id }),
      () =>
        t.plan.create(other, { title: 'X', intervalDays: 1, dueDate: TODAY, assigneeId: anna! }),
      () => t.plan.update(other, { taskId: own.id, assigneeId: anna! }),
      () => t.swap.offer(other, { taskId, toUserId: finn! }),
      () => t.swap.offer(other, { taskId: own.id, toUserId: anna! }),
      () => t.swap.offer(other, { taskId: own.id, toUserId: finn!, counterTaskId: taskId }),
      () => t.swap.accept(other, { swapId: offer.id }),
      () => t.swap.decline(other, { swapId: offer.id }),
      () => t.swap.withdraw(other, { swapId: offer.id }),
      () => t.wg.makeAdmin(other, { userId: jonas! }),
      () => t.wg.removeMember(other, { userId: jonas! }),
      () => t.wg.restoreMember(other, { userId: jonas! }),
    ];
    for (const call of calls) expect(failure(call)).toEqual([404, 'NICHT_GEFUNDEN']);
    expect(t.db.serialize().equals(before)).toBe(true);
    expect(t.plan.list(other).tasks.map((x) => x.id)).toEqual([own.id]);
    expect(t.plan.listCompletions(other, { limit: 10 }).completions).toEqual([]);
    expect(t.swap.list(other)).toEqual({ incoming: [], outgoing: [], history: [] });
  });
});

describe('WG verwalten (US-A-5)', () => {
  it('AK-A-5a: Name, Code, Mitglieder mit Rolle und „gerade weg“', () => {
    const t = setup();
    const [anna, jonas] = t.household('Anna', 'Jonas');
    t.away(jonas!, TODAY, TODAY);
    const data = contracted('Wg', t.wg.get(t.actor(anna!)));
    expect(data.name).toBe('WG Testallee 1');
    expect(data.members.map((m) => [m.name, m.role, m.away])).toEqual([
      ['Anna', 'admin', false],
      ['Jonas', 'member', true],
    ]);
  });

  it('AK-A-5b: nur Admins erneuern den Code, danach gilt nur der neue', () => {
    const t = setup();
    const [anna, jonas] = t.household('Anna', 'Jonas');
    expect(failure(() => t.wg.renewCode(t.actor(jonas!)))).toEqual([403, 'NUR_ADMIN']);
    const { inviteCode } = t.wg.renewCode(t.actor(anna!));
    expect(t.wg.get(t.actor(anna!)).inviteCode).toBe(inviteCode);
    expect(t.wg.join({ userId: t.addUser('Mira') }, { code: inviteCode }).members).toHaveLength(3);
  });

  it('AK-A-5c: nur Admins machen zum Admin', () => {
    const t = setup();
    const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira');
    expect(failure(() => t.wg.makeAdmin(t.actor(jonas!), { userId: mira! }))).toEqual([
      403,
      'NUR_ADMIN',
    ]);
    contracted('Wg', t.wg.makeAdmin(t.actor(anna!), { userId: jonas! }));
    expect(t.actor(jonas!).role).toBe('admin');
  });

  it('AK-A-5d: Entfernen verteilt Aufgaben nach R2, lässt Angebote verfallen und sperrt', () => {
    const t = setup();
    const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira');
    t.task(anna!, anna);
    const first = t.task(anna!, jonas);
    const second = t.task(anna!, jonas);
    t.plan.update(t.actor(anna!), { taskId: second.id, paused: true });
    // Angebot ohne Gegenaufgabe an Jonas: verfällt trotzdem sofort (R5).
    const own = t.task(anna!, mira);
    const offer = t.swap.offer(t.actor(mira!), { taskId: own.id, toUserId: jonas! });

    expect(failure(() => t.wg.removeMember(t.actor(mira!), { userId: jonas! }))).toEqual([
      403,
      'NUR_ADMIN',
    ]);
    expect(failure(() => t.wg.removeMember(t.actor(anna!), { userId: anna! }))).toEqual([
      409,
      'SELBST_ENTFERNEN',
    ]);
    const removed = contracted(
      'MemberRemoved',
      t.wg.removeMember(t.actor(anna!), { userId: jonas! }),
    );
    expect(removed.reassignedCount).toBe(2);
    expect(findMembership(t.db, jonas!)).toBeNull();
    const tasks = t.plan.list(t.actor(anna!)).tasks;
    // Anna und Mira haben je eine Aufgabe: Gleichstand, also Anna; die pausierte zählt nicht.
    expect(tasks.find((x) => x.id === first.id)!.assignee.id).toBe(anna);
    expect(tasks.find((x) => x.id === second.id)!.assignee.id).toBe(mira);
    const [expired] = t.swap.list(t.actor(mira!)).history;
    expect(expired).toMatchObject({ id: offer.id, status: 'expired', to: { former: true } });
    expect(expired!.to.name).toBe('Ehemaliges Mitglied');
  });

  it('AK-A-5e: Rückgängig bringt Mitglied und unveränderte Aufgaben zurück, Angebote nicht', () => {
    const t = setup();
    const [anna, jonas] = t.household('Anna', 'Jonas');
    const kept = t.task(anna!, jonas);
    const edited = t.task(anna!, jonas);
    const offer = t.swap.offer(t.actor(jonas!), { taskId: kept.id, toUserId: anna! });
    t.away(jonas!, '2027-02-01', '2027-02-02');
    t.wg.removeMember(t.actor(anna!), { userId: jonas! });
    t.plan.update(t.actor(anna!), { taskId: edited.id, title: 'Inzwischen geändert' });

    const restored = contracted('Wg', t.wg.restoreMember(t.actor(anna!), { userId: jonas! }));
    expect(restored.members.map((m) => m.id)).toEqual([anna, jonas]);
    const owners = t.plan.list(t.actor(anna!)).tasks.map((x) => [x.id, x.assignee.id]);
    expect(owners).toEqual([
      [kept.id, jonas],
      [edited.id, anna],
    ]);
    expect(t.swap.list(t.actor(anna!)).history).toMatchObject([
      { id: offer.id, status: 'expired' },
    ]);
    const absences = t.db.prepare('SELECT COUNT(*) FROM absences WHERE deleted_at IS NULL');
    expect(absences.pluck().get()).toBe(1);
    expect(failure(() => t.wg.restoreMember(t.actor(anna!), { userId: jonas! }))).toEqual([
      409,
      'RUECKGAENGIG_NICHT_MOEGLICH',
    ]);
  });

  it('AK-A-5e: Angebote auf übernommene Aufgaben verfallen beim Rückgängig (R5)', () => {
    const t = setup();
    const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira');
    const task = t.task(anna!, jonas);
    t.wg.removeMember(t.actor(anna!), { userId: jonas! });
    const taker = t.plan.list(t.actor(anna!)).tasks[0]!.assignee.id;
    const to = taker === anna ? mira! : anna!;
    const offer = t.swap.offer(t.actor(taker), { taskId: task.id, toUserId: to });
    t.wg.restoreMember(t.actor(anna!), { userId: jonas! });
    expect(t.swap.list(t.actor(taker)).outgoing).toEqual([]);
    expect(t.swap.list(t.actor(taker)).history).toMatchObject([
      { id: offer.id, status: 'expired' },
    ]);
  });

  it('AK-A-5e: ein gelöschtes Konto wird nicht zurückgeholt', () => {
    const t = setup();
    const [anna, jonas] = t.household('Anna', 'Jonas');
    t.wg.removeMember(t.actor(anna!), { userId: jonas! });
    t.db
      .prepare('UPDATE users SET email = NULL, deleted_at = ? WHERE id = ?')
      .run(t.clock.now().toISOString(), jonas);
    expect(failure(() => t.wg.restoreMember(t.actor(anna!), { userId: jonas! }))).toEqual([
      409,
      'RUECKGAENGIG_NICHT_MOEGLICH',
    ]);
    expect(t.wg.get(t.actor(anna!)).members).toHaveLength(1);
  });

  it('AK-A-5e: nach 10 Minuten, nach Neugründung oder Wiederbeitritt: 409; nur Admins', () => {
    const t = setup();
    const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira');
    const undo = (by: number, userId: number) => () => t.wg.restoreMember(t.actor(by), { userId });
    const impossible = [409, 'RUECKGAENGIG_NICHT_MOEGLICH'];
    expect(failure(undo(anna!, jonas!))).toEqual([404, 'NICHT_GEFUNDEN']);

    t.wg.removeMember(t.actor(anna!), { userId: jonas! });
    expect(failure(undo(mira!, jonas!))).toEqual([403, 'NUR_ADMIN']);
    t.wg.create({ userId: jonas! }, { name: 'Neu' });
    expect(failure(undo(anna!, jonas!))).toEqual(impossible);
    t.wg.leave(t.actor(jonas!));
    t.clock.advance(11);
    expect(failure(undo(anna!, jonas!))).toEqual(impossible);

    t.wg.removeMember(t.actor(anna!), { userId: mira! });
    t.wg.join({ userId: mira! }, { code: t.wg.get(t.actor(anna!)).inviteCode });
    t.wg.leave(t.actor(mira!));
    expect(failure(undo(anna!, mira!))).toEqual(impossible);
  });
});

describe('WG verlassen (US-A-6)', () => {
  it('AK-A-6a: Aufgaben gehen an andere, Angebote verfallen, Konto bleibt', () => {
    const t = setup();
    const [anna, jonas] = t.household('Anna', 'Jonas');
    const task = t.task(anna!, jonas);
    t.swap.offer(t.actor(jonas!), { taskId: task.id, toUserId: anna! });
    t.away(jonas!, TODAY, TODAY);
    const left = contracted('WgLeft', t.wg.leave(t.actor(jonas!)));
    expect(left).toEqual({ wgDeleted: false, reassignedCount: 1, newAdmin: null });
    expect(t.plan.list(t.actor(anna!)).tasks[0]!.assignee.id).toBe(anna);
    expect(t.swap.list(t.actor(anna!)).history[0]!.status).toBe('expired');
    expect(t.db.prepare('SELECT COUNT(*) FROM absences').pluck().get()).toBe(0);
    expect(t.db.prepare('SELECT COUNT(*) FROM users').pluck().get()).toBe(2);
  });

  it('AK-A-6b: geht der letzte Admin, rückt das älteste Mitglied nach', () => {
    const t = setup();
    const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira');
    const left = contracted('WgLeft', t.wg.leave(t.actor(anna!)));
    expect(left.newAdmin).toMatchObject({ id: jonas, name: 'Jonas', former: false });
    expect(t.actor(jonas!).role).toBe('admin');
    expect(t.actor(mira!).role).toBe('member');
  });

  it('AK-A-6c: geht die letzte Person, werden WG, Daten und Code gelöscht', () => {
    const t = setup();
    const [anna, jonas] = t.household('Anna', 'Jonas');
    const task = t.task(anna!, anna);
    const other = t.task(anna!, jonas);
    t.plan.complete(t.actor(anna!), { taskId: task.id, dueDate: TODAY });
    t.swap.offer(t.actor(jonas!), { taskId: other.id, toUserId: anna! });
    t.away(anna!, TODAY, TODAY);
    const { inviteCode } = t.wg.get(t.actor(anna!));
    t.wg.leave(t.actor(jonas!));
    expect(contracted('WgLeft', t.wg.leave(t.actor(anna!))).wgDeleted).toBe(true);
    for (const table of ['wgs', 'memberships', 'tasks', 'completions', 'swaps', 'absences']) {
      expect(t.db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get()).toBe(0);
    }
    expect(failure(() => t.wg.join({ userId: anna! }, { code: inviteCode }))).toEqual([
      404,
      'CODE_UNBEKANNT',
    ]);
  });

  it('AK-A-6d: wer zurückkommt, ist Mitglied (nicht Admin) und hat den alten Platz', () => {
    const t = setup();
    const [anna, jonas, mira] = t.household('Anna', 'Jonas', 'Mira');
    t.wg.makeAdmin(t.actor(anna!), { userId: jonas! });
    t.wg.leave(t.actor(jonas!));
    t.clock.advance(60);
    const code = t.wg.get(t.actor(anna!)).inviteCode;
    const back = t.wg.join({ userId: jonas! }, { code });
    expect(back.members.map((m) => m.id)).toEqual([anna, jonas, mira]);
    expect(t.actor(jonas!).role).toBe('member');
  });
});
