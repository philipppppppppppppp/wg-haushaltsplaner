/**
 * GET /api/overview: setzt „Mein Plan“ aus den Services der Features zusammen (deshalb außerhalb
 * von features/). Der noch nicht gebaute Bereich Anwesenheit liefert eine leere
 * Liste; #31 ergänzt ihn hier.
 */
import { Router } from 'express';
import type { Actor } from '../domain/actor.js';
import { createAufteilungService } from '../features/aufteilung/service.js';
import { createDuellService } from '../features/duell/service.js';
import { createEinkaufService } from '../features/einkauf/service.js';
import { createHaushaltsplanService } from '../features/haushaltsplan/service.js';
import { createTauschService } from '../features/tausch/service.js';
import { createWgService } from '../features/wg/service.js';
import { memberOnly, type RouteDeps } from '../http/routes.js';
import { currentActor } from '../middleware/auth.js';
import type { Guards } from '../middleware/guards.js';

export function overviewRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const wg = createWgService(db, { now });
  const plan = createHaushaltsplanService(db, { now });
  const tausch = createTauschService(db, { now });
  const duell = createDuellService(db, { now });
  const aufteilung = createAufteilungService(db, { now });
  const einkauf = createEinkaufService(db, { now });

  function overview(actor: Actor) {
    const { today, tasks } = plan.list(actor);
    const myTasks = tasks.filter((task) => task.assignee.id === actor.userId && !task.paused);
    const { doneLast7Days, wgTaskCount } = plan.getStats(actor);
    const incomingSwaps = tausch.list(actor).incoming;
    const incomingDuels = duell.list(actor).incoming;
    return {
      today,
      wgName: wg.get(actor).name,
      counts: {
        incomingSwaps: incomingSwaps.length,
        incomingDuels: incomingDuels.length,
      },
      stats: {
        open: myTasks.length,
        overdue: myTasks.filter((task) => task.dueDate < today).length,
        doneLast7Days,
      },
      wgTaskCount,
      myTasks,
      incomingSwaps,
      incomingDuels,
      absences: [],
      balanceCents: aufteilung.balanceOf(actor),
      ...einkauf.openSummary(actor),
      recentCompletions: plan.listCompletions(actor, { limit: 5 }).completions,
    };
  }

  const router = Router();
  router.get('/', memberOnly(guards), (_req, res) => {
    res.json(overview(currentActor(res)));
  });
  return router;
}
