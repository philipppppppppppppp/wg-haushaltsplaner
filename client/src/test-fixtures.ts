/* Erfundene Daten für Tests, gegen die Vertragstypen geprüft. */
import type {
  DuelList,
  FinishedDuel,
  Member,
  Overview,
  PersonRef,
  SwapList,
  SwapOffer,
  Task,
  TaskList,
  UnresolvedDuel,
  Wg,
} from './api/types';
import { overview, wg } from './test-utils';

export const TODAY = '2026-12-26';

const person = (id: number, name: string, color: string): PersonRef => ({
  id,
  name,
  color,
  former: false,
});
export const anna = person(1, 'Anna', '#2f7d6a');
export const ben = person(2, 'Ben', '#b35f0e');
export const carla = person(3, 'Carla', '#6d50bd');

const member = (who: PersonRef, away = false): Member => ({
  id: who.id,
  name: who.name,
  color: who.color,
  role: who.id === anna.id ? 'admin' : 'member',
  away,
  joinedAt: '2026-12-01T10:00:00.000Z',
});

export const fullWg = (awayIds: number[] = []): Wg => ({
  ...wg,
  members: [anna, ben, carla].map((who) => member(who, awayIds.includes(who.id))),
});

/** Sitzung und geladene WG müssen zur eigenen Rolle dasselbe sagen. */
export const withOwnRole = (of: Wg, role: Wg['members'][number]['role']): Wg => ({
  ...of,
  members: of.members.map((other) => (other.id === anna.id ? { ...other, role } : other)),
});

export const task = (values: Partial<Task> & Pick<Task, 'id' | 'title'>): Task => ({
  intervalDays: 7,
  dueDate: TODAY,
  paused: false,
  assignee: anna,
  assigneeAway: false,
  upcoming: [ben, carla],
  ...values,
});

export const bath = task({ id: 11, title: 'Bad putzen', dueDate: '2026-12-24' });
export const trash = task({ id: 12, title: 'Müll rausbringen' });
export const plants = task({ id: 13, title: 'Pflanzen gießen', dueDate: '2027-01-05' });
export const kitchen = task({ id: 14, title: 'Küche wischen', assignee: ben, dueDate: '2026-12-27' });
export const windows = task({ id: 15, title: 'Fenster putzen', paused: true, assignee: carla });

export const taskList = (tasks: Task[] = [bath, trash, plants, kitchen, windows]): TaskList => ({
  today: TODAY,
  tasks,
});

export const offer = (values: Partial<SwapOffer> = {}): SwapOffer => ({
  id: 31,
  from: ben,
  to: anna,
  task: { id: kitchen.id, title: kitchen.title, dueDate: kitchen.dueDate },
  counterTask: null,
  status: 'open',
  createdAt: '2026-12-25T09:00:00.000Z',
  resolvedAt: null,
  ...values,
});

export const swapList = (values: Partial<SwapList> = {}): SwapList => ({
  incoming: [],
  outgoing: [],
  history: [],
  ...values,
});

export const planOverview = (values: Partial<Overview> = {}): Overview => ({
  ...overview,
  stats: { open: 3, overdue: 1, doneLast7Days: 2 },
  wgTaskCount: 5,
  myTasks: [bath, trash, plants],
  ...values,
});

const brief = ({ id, title, dueDate }: Task) => ({ id, title, dueDate });

/** Ben fordert Anna heraus. */
export const duel = (values: Partial<UnresolvedDuel> = {}): UnresolvedDuel => ({
  id: 41,
  challenger: ben,
  opponent: anna,
  challengerStake: brief(kitchen),
  game: 'ssp',
  seed: null,
  opponentStake: null,
  status: 'open',
  createdAt: '2026-12-26T09:00:00.000Z',
  resolvedAt: null,
  result: null,
  ...values,
});

/** Anna gewinnt 1:0, Ben bekommt ihren Einsatz „Bad putzen“. */
export const finishedDuel = (result: Partial<FinishedDuel['result']> = {}): FinishedDuel => ({
  id: 40,
  challenger: ben,
  opponent: anna,
  challengerStake: brief(kitchen),
  game: 'ssp',
  seed: null,
  opponentStake: brief(bath),
  status: 'finished',
  createdAt: '2026-12-23T09:00:00.000Z',
  resolvedAt: '2026-12-24T09:00:00.000Z',
  result: {
    scores: null,
    rounds: [
      { challengerMove: 'paper', opponentMove: 'scissors', winner: 'opponent' },
      { challengerMove: 'rock', opponentMove: 'rock', winner: null },
      { challengerMove: 'paper', opponentMove: 'paper', winner: null },
    ],
    challengerWins: 0,
    opponentWins: 1,
    winner: anna,
    transferredTask: brief(bath),
    ...result,
  },
});

export const duelList = (values: Partial<DuelList> = {}): DuelList => ({
  incoming: [],
  outgoing: [],
  history: [],
  ...values,
});
