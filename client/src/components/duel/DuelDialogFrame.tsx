/* Gemeinsamer Rahmen für „Herausfordern“ und „Spielen“: eigene Aufgaben laden. */
import { useState, type ReactNode } from 'react';
import { RequestError } from '../../api/client';
import { listTasks } from '../../api/tasks';
import type { Id, Task, TaskList } from '../../api/types';
import { dataChanged, useOnDataChange } from '../../lib/changes';
import { dueLabel } from '../../lib/format';
import type { Option } from '../../lib/useHeldChoice';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useRefreshWgOnOpen } from '../../lib/wg';
import { Dialog } from '../Dialog';
import { ErrorState, Skeleton } from '../States';

export const openTasksOf = (list: TaskList, userId: Id): Task[] =>
  list.tasks.filter((task) => task.assignee.id === userId && !task.paused);

export const stakeOptions = (tasks: Task[], today: string): Option[] =>
  tasks.map((task) => ({
    value: String(task.id),
    label: task.title,
    note: `, ${dueLabel(task.dueDate, today)}`,
  }));

/** Zustandsfehler: sagen, wie es weitergeht, und die Listen neu laden. */
const NEXT_STEP: Partial<Record<string, string>> = {
  DUELL_NICHT_OFFEN: ' Schließe das Fenster, die Liste ist schon aktualisiert.',
};

export async function sendDuel<T>(action: () => Promise<T>): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (!(error instanceof RequestError) || error.status === 400) throw error;
    dataChanged();
    const next = NEXT_STEP[error.code] ?? '';
    throw new RequestError(error.status, error.code, error.message + next, error.fields);
  }
}

/** Der Server weist das Protokoll ab. Die Meldung am Feld `log` hat im Formular keinen Platz. */
export const logRejected = (error: unknown): error is RequestError =>
  error instanceof RequestError && error.status === 400 && error.fields.log !== undefined;

export const UNREADABLE_MESSAGE =
  'Dieses Spiel ließ sich nicht auswerten. Spiel es noch einmal.';

interface Props {
  title: string;
  onClose: () => void;
  /** Warum es gerade gar nicht geht; dann gibt es kein Formular. */
  explain: (list: TaskList) => string | null;
  children: (list: TaskList) => ReactNode;
}

export function DuelDialogFrame({ title, onClose, explain, children }: Props) {
  useRefreshWgOnOpen();
  const { data, error, reload, refresh } = useLoad(listTasks);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);
  // Ist das Formular einmal da, bleibt es: Eingaben verschwinden nicht beim Nachladen.
  const [started, setStarted] = useState(false);

  function content() {
    if (!data) return error === null ? <Skeleton /> : <ErrorState error={error} onRetry={reload} />;
    const text = started ? null : explain(data);
    if (text) return <p className="wg-muted">{text}</p>;
    if (!started) setStarted(true);
    return children(data);
  }

  return (
    <Dialog title={title} onClose={onClose}>
      {content()}
    </Dialog>
  );
}
