/* Aufgabe abhaken, mit „Rückgängig“ (AK-F1-3a, 3e). */
import { completeTask, undoCompletion } from '../api/tasks';
import type { Task } from '../api/types';
import { formatShortDate } from './format';
import { useMember } from './session';
import { undoWith, useAction } from './useAction';

export function useComplete() {
  const { user } = useMember();
  const { run, busy } = useAction();

  const complete = (task: Task) =>
    run(String(task.id), async () => {
      const done = await completeTask(task.id, task.dueDate);
      const { assignee, dueDate } = done.task;
      const next = assignee.id === user.id ? 'wieder du' : assignee.name;
      return {
        message: `Erledigt! Nächste Runde: ${next} am ${formatShortDate(dueDate)}`,
        undo: undoWith(() => undoCompletion(done.completion.id)),
      };
    });

  return { complete, isBusy: (task: Task) => busy.has(String(task.id)) };
}
