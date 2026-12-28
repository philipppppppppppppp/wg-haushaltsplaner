/** Aufgaben tauschen (US-F2-1, US-F2-2). */
import type { Db } from '../../db/database.js';
import type { Actor } from '../../domain/actor.js';
import { dayOf, type Clock } from '../../domain/clock.js';
import { notFound } from '../../domain/errors.js';
import { listMembers, requireMember } from '../../domain/members.js';
import { expireOffersForTask } from '../../domain/offers.js';
import {
  selectSwaps,
  swapViewer,
  type SwapRow,
  type SwapStatus,
  type SwapView,
} from '../../domain/swapViews.js';
import { requireTask, setAssignee } from '../../domain/tasks.js';
import { AppError } from '../../lib/errors.js';
import { assertPresent, assertTradable, type Trade } from './rules.js';

export interface SwapInput {
  taskId: number;
  toUserId: number;
  counterTaskId?: number;
}

/** AK-F2-2c: welche Seite darf was (auch Admins dürfen nicht für andere). */
const ACTING_SIDE = {
  accepted: 'toUserId',
  declined: 'toUserId',
  withdrawn: 'fromUserId',
} as const;

export function createTauschService(db: Db, deps: Clock) {
  function view(wgId: number, swapId: number): SwapView {
    const [row] = selectSwaps(db, 'WHERE s.id = ? AND s.wg_id = ?', swapId, wgId);
    return swapViewer(db, wgId)(row!);
  }

  /** Lädt das Angebot und prüft in dieser Reihenfolge: WG (404), Recht (403), Zustand (409). */
  function openSwap(actor: Actor, swapId: number, action: keyof typeof ACTING_SIDE): SwapRow {
    const [row] = selectSwaps(db, 'WHERE s.id = ? AND s.wg_id = ?', swapId, actor.wgId);
    if (!row) throw notFound();
    if (row[ACTING_SIDE[action]] !== actor.userId) {
      throw new AppError(
        403,
        'NICHT_BERECHTIGT',
        'Das dürfen nur die betroffenen Personen. Bitte sie darum.',
      );
    }
    if (row.status !== 'open') {
      throw new AppError(409, 'ANGEBOT_NICHT_OFFEN', 'Dieses Angebot gilt nicht mehr.');
    }
    return row;
  }

  function resolve(swapId: number, status: SwapStatus): void {
    db.prepare('UPDATE swaps SET status = ?, resolved_at = ? WHERE id = ?').run(
      status,
      deps.now().toISOString(),
      swapId,
    );
  }

  function tradeOf(wgId: number, row: SwapRow): Trade {
    return {
      fromUserId: row.fromUserId,
      toUserId: row.toUserId,
      task: requireTask(db, wgId, row.taskId),
      counterTask: row.counterTaskId === null ? null : requireTask(db, wgId, row.counterTaskId),
    };
  }

  function close(actor: Actor, swapId: number, status: 'declined' | 'withdrawn'): SwapView {
    return db.transaction(() => {
      openSwap(actor, swapId, status);
      resolve(swapId, status);
      return view(actor.wgId, swapId);
    })();
  }

  return {
    list(actor: Actor) {
      const toView = swapViewer(db, actor.wgId);
      const open = (column: 'to_user_id' | 'from_user_id') =>
        selectSwaps(
          db,
          `WHERE s.wg_id = ? AND s.status = 'open' AND s.${column} = ? ORDER BY s.id DESC`,
          actor.wgId,
          actor.userId,
        ).map(toView);
      const history = selectSwaps(
        db,
        `WHERE s.wg_id = ? AND s.status <> 'open' ORDER BY s.resolved_at DESC, s.id DESC LIMIT 10`,
        actor.wgId,
      ).map(toView);
      return { incoming: open('to_user_id'), outgoing: open('from_user_id'), history };
    },

    offer(actor: Actor, input: SwapInput): SwapView {
      return db.transaction(() => {
        requireMember(listMembers(db, actor.wgId), input.toUserId);
        const trade: Trade = {
          fromUserId: actor.userId,
          toUserId: input.toUserId,
          task: requireTask(db, actor.wgId, input.taskId),
          counterTask:
            input.counterTaskId === undefined
              ? null
              : requireTask(db, actor.wgId, input.counterTaskId),
        };
        assertTradable(trade);
        const now = deps.now();
        assertPresent(db, actor.wgId, trade, dayOf(now));
        const id = db
          .prepare(
            `INSERT INTO swaps (wg_id, from_user_id, to_user_id, task_id, counter_task_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
          )
          .pluck()
          .get(
            actor.wgId,
            actor.userId,
            input.toUserId,
            input.taskId,
            input.counterTaskId ?? null,
            now.toISOString(),
          ) as number;
        return view(actor.wgId, id);
      })();
    },

    accept(actor: Actor, input: { swapId: number }): SwapView {
      return db.transaction(() => {
        const trade = tradeOf(actor.wgId, openSwap(actor, input.swapId, 'accepted'));
        assertTradable(trade);
        const now = deps.now();
        assertPresent(db, actor.wgId, trade, dayOf(now));
        setAssignee(db, trade.task.id, trade.toUserId);
        if (trade.counterTask) setAssignee(db, trade.counterTask.id, trade.fromUserId);
        resolve(input.swapId, 'accepted');
        for (const task of [trade.task, trade.counterTask]) {
          if (task) expireOffersForTask(db, task.id, now, input.swapId);
        }
        return view(actor.wgId, input.swapId);
      })();
    },

    decline(actor: Actor, input: { swapId: number }): SwapView {
      return close(actor, input.swapId, 'declined');
    },

    withdraw(actor: Actor, input: { swapId: number }): SwapView {
      return close(actor, input.swapId, 'withdrawn');
    },
  };
}
