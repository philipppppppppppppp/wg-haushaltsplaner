/**
 * GET /api/overview: setzt „Mein Plan“ aus den Services der Features zusammen (deshalb außerhalb
 * von features/). Noch nicht gebaute Bereiche (Kosten, Einkauf, Anwesenheit) liefern
 * leere Listen bzw. 0; #29 und #31 ergänzen sie hier.
 */
import { Router } from 'express';
import type { Actor } from '../domain/actor.js';
import { createDuellService } from '../features/duell/service.js';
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
      balanceCents: 0,
      shoppingOpenCount: 0,
      shoppingItems: [],
      recentCompletions: plan.listCompletions(actor, { limit: 5 }).completions,
    };
  }

  const router = Router();
  router.get('/', memberOnly(guards), (_req, res) => {
    res.json(overview(currentActor(res)));
  });
  return router;
}
