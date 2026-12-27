/** Integrationstest M1 auf Service-Ebene: echte SQLite-Datei mit allen Migrationen. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate, openDatabase } from "../db/database.js";
import { seedDemo } from "../db/seed.js";
import { findMembership } from "../domain/members.js";
import { createHaushaltsplanService } from "../features/haushaltsplan/service.js";
import { createTauschService } from "../features/tausch/service.js";
import { createWgService } from "../features/wg/service.js";
import { contracted, START } from "./fixture.js";

let dir: string;
beforeAll(() => (dir = mkdtempSync(path.join(tmpdir(), "wg-m1-"))));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it("WG gründen, beitreten, planen, abhaken, tauschen, abwesend, entfernen, rückgängig", async () => {
  const file = path.join(dir, "wg.db");
  const db = openDatabase(file);
  expect(migrate(db)).toEqual([
    "001_auth.sql",
    "002_wg_plan_tausch.sql",
    "003_duell.sql",
  ]);
  let instant = START;
  const clock = { now: () => new Date(instant) };
  // Die Demo-WG liegt daneben und darf von nichts hier berührt werden.
  await seedDemo(db, { ...clock, hashPassword: () => "attrappe" });
  const wg = createWgService(db, clock);
  const plan = createHaushaltsplanService(db, clock);
  const swap = createTauschService(db, clock);

  const [anna, jonas, mira] = ["Anna", "Jonas", "Mira"].map(
    (name, i) =>
      db
        .prepare(
          "INSERT INTO users (email, display_name) VALUES (?, ?) RETURNING id",
        )
        .pluck()
        .get(`neu${i}@wg.local`, name) as number,
  ) as [number, number, number];
  const actor = (userId: number) => ({
    userId,
    ...findMembership(db, userId)!,
  });

  const home = contracted(
    "Wg",
    wg.create({ userId: anna }, { name: "WG Ulmenweg" }),
  );
  wg.join({ userId: jonas }, { code: home.inviteCode });
  wg.join({ userId: mira }, { code: home.inviteCode });
  const make = (title: string) =>
    plan.create(actor(anna), { title, intervalDays: 7, dueDate: "2026-12-26" });
  const [bad, kueche, muell] = ["Bad", "Küche", "Müll"].map(make) as [
    ReturnType<typeof make>,
    ReturnType<typeof make>,
    ReturnType<typeof make>,
  ];
  expect([bad, kueche, muell].map((t) => t.assignee.id)).toEqual([
    anna,
    jonas,
    mira,
  ]);

  const done = plan.complete(actor(anna), {
    taskId: bad.id,
    dueDate: bad.dueDate,
  });
  contracted("TaskCompleted", done);
  expect(done.task.assignee.id).toBe(jonas);

  const offer = swap.offer(actor(jonas), {
    taskId: kueche.id,
    toUserId: mira,
    counterTaskId: muell.id,
  });
  contracted("Swap", swap.accept(actor(mira), { swapId: offer.id }));

  db.prepare(
    `INSERT INTO absences (wg_id, user_id, from_date, to_date, created_at) VALUES (?, ?, ?, ?, ?)`,
  ).run(home.id, anna, "2027-01-02", "2027-01-09", START);
  // Am selben Tag lässt sich der nächste Termin nicht gleich mit abhaken (AK-F1-3d).
  const second = { taskId: bad.id, dueDate: done.task.dueDate };
  expect(() => plan.complete(actor(jonas), second)).toThrow(
    "inzwischen geändert",
  );
  instant = "2026-12-27T12:00:00.000Z";
  const next = plan.complete(actor(jonas), second);
  expect(next.task.assignee.id).toBe(mira);

  const removed = wg.removeMember(actor(anna), { userId: mira });
  expect(removed.reassignedCount).toBe(2);
  expect(
    plan.list(actor(anna)).tasks.every((t) => t.assignee.id !== mira),
  ).toBe(true);
  wg.restoreMember(actor(anna), { userId: mira });
  expect(
    plan.list(actor(anna)).tasks.filter((t) => t.assignee.id === mira),
  ).toHaveLength(2);

  instant = "2026-12-28T12:00:00.000Z";
  const last = plan.complete(actor(mira), {
    taskId: bad.id,
    dueDate: next.task.dueDate,
  });
  const undone = plan.undoCompletion(actor(anna), {
    completionId: last.completion.id,
  });
  expect(undone).toMatchObject({
    dueDate: next.task.dueDate,
    assignee: { id: mira },
  });
  contracted("TaskList", plan.list(actor(anna)));
  db.close();

  // Nach dem Neustart ist alles noch da.
  const reopened = openDatabase(file);
  expect(migrate(reopened)).toEqual([]);
  expect(reopened.pragma("foreign_key_check")).toEqual([]);
  const owners = createHaushaltsplanService(reopened, clock)
    .list({ userId: anna, wgId: home.id, role: "admin" })
    .tasks.map((t) => [t.title, t.assignee.id]);
  expect(owners).toHaveLength(3);
  expect(reopened.prepare("SELECT COUNT(*) FROM tasks").pluck().get()).toBe(12);
  reopened.close();
});
