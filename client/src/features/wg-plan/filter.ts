import type { Id, Task } from '../../api/types';

export const FILTERS = [
  { value: 'all', label: 'Alle' },
  { value: 'mine', label: 'Meine' },
  { value: 'active', label: 'Aktiv' },
  { value: 'paused', label: 'Pausiert' },
] as const;

export type Filter = (typeof FILTERS)[number]['value'];

const MATCHES: Record<Filter, (task: Task, me: Id) => boolean> = {
  all: () => true,
  mine: (task, me) => task.assignee.id === me,
  active: (task) => !task.paused,
  paused: (task) => task.paused,
};

export const filterTasks = (tasks: Task[], filter: Filter, me: Id) =>
  tasks.filter((task) => MATCHES[filter](task, me));
