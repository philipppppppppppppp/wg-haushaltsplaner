/* Pausieren, Fortsetzen und Löschen (AK-F1-4c, 5b, 5c). */
import { deleteTask, restoreTask, updateTask } from '../../api/tasks';
import type { Task } from '../../api/types';
import { useToast } from '../../components/toastContext';
import { dataChanged } from '../../lib/changes';
import { undoWith, useAction } from '../../lib/useAction';

export function useTaskAdmin() {
  const { run, busy } = useAction();
  const showToast = useToast();

  const togglePause = (task: Task) =>
    run(String(task.id), async () => {
      await updateTask(task.id, { paused: !task.paused });
      return { message: task.paused ? `„${task.title}“ läuft wieder.` : `„${task.title}“ pausiert.` };
    });

  async function remove(task: Task) {
    try {
      await deleteTask(task.id);
      showToast({ message: 'Aufgabe gelöscht.', undo: undoWith(() => restoreTask(task.id)) });
    } finally {
      dataChanged();
    }
  }

  return { togglePause, remove, isBusy: (task: Task) => busy.has(String(task.id)) };
}
