import type { Overview, Task } from '../../api/types';

/** Zuerst Überfällige, sonst heute Fällige (AK-F1-2b). */
export function headline({ stats, myTasks, today }: Overview): string {
  const { overdue } = stats;
  if (overdue === 1) return 'Eine Aufgabe ist überfällig';
  if (overdue > 1) return `${overdue} Aufgaben sind überfällig`;
  const due = myTasks.filter((task) => task.dueDate === today).length;
  if (due === 1) return 'Heute ist eine Aufgabe dran';
  return due > 1 ? `Heute sind ${due} Aufgaben dran` : 'Heute ist nichts fällig';
}

/** Gruppen nach Fälligkeit; die Reihenfolge darin kommt vom Server. */
export function groupByDue(tasks: Task[], today: string) {
  return [
    { title: 'Überfällig', tasks: tasks.filter((task) => task.dueDate < today) },
    { title: 'Heute', tasks: tasks.filter((task) => task.dueDate === today) },
    { title: 'Demnächst', tasks: tasks.filter((task) => task.dueDate > today) },
  ].filter((group) => group.tasks.length > 0);
}
