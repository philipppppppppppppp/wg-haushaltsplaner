/* Tausch anbieten (US-F2-1). */
import { useState } from 'react';
import { RequestError } from '../../api/client';
import { createSwap } from '../../api/swaps';
import { listTasks } from '../../api/tasks';
import type { Id, Member, Task, TaskList } from '../../api/types';
import { dataChanged, useOnDataChange } from '../../lib/changes';
import { dueLabel } from '../../lib/format';
import { staleErrors, useHeldChoice, type Option } from '../../lib/useHeldChoice';
import { useMember } from '../../lib/session';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useSubmit } from '../../lib/useSubmit';
import { useRefreshWgOnOpen, useWg } from '../../lib/wg';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { ChoiceField } from '../ChoiceField';
import { FormAlert } from '../Field';
import { ErrorState, Skeleton } from '../States';
import { useToast } from '../toastContext';

type Values = { taskId: string; toUserId: string; counterTaskId: string };

const openTasksOf = (tasks: Task[], userId: Id) =>
  tasks.filter((task) => task.assignee.id === userId && !task.paused);

const taskOptions = (tasks: Task[], today: string): Option[] =>
  tasks.map((task) => ({
    value: String(task.id),
    label: task.title,
    note: ` · ${dueLabel(task.dueDate, today)}`,
  }));

const personOptions = (members: Member[]): Option[] =>
  members.map((member) => ({
    value: String(member.id),
    label: member.name,
    note: member.away ? ' (gerade weg)' : '',
  }));

function explanation(others: Member[], mine: Task[]): string | null {
  if (others.length === 0) {
    return 'Du bist noch allein in der WG. Lade zuerst Mitbewohner ein, den Code findest du auf „Mein Plan“.';
  }
  return mine.length === 0 ? 'Du hast gerade keine offenen Aufgaben zum Tauschen.' : null;
}

interface FormProps {
  list: TaskList;
  mine: Task[];
  others: Member[];
  initialTaskId?: Id;
  onClose: () => void;
}

/** Die drei Auswahlfelder; „Im Gegenzug“ hängt an der gewählten Person. */
function useSwapChoices({ list, mine, others, initialTaskId }: Omit<FormProps, 'onClose'>) {
  const task = useHeldChoice(
    taskOptions(mine, list.today),
    initialTaskId === undefined ? undefined : String(initialTaskId),
  );
  const person = useHeldChoice(personOptions(others));
  const other = others.find((member) => String(member.id) === person.value);
  const counter = useHeldChoice(
    [
      { value: '', label: 'Nichts, einfach abgeben' },
      ...taskOptions(other ? openTasksOf(list.tasks, other.id) : [], list.today),
    ],
    '',
  );
  return { task, person, counter, other };
}

function SwapForm(props: FormProps) {
  const { onClose } = props;
  const showToast = useToast();
  const { task, person, counter, other } = useSwapChoices(props);

  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate: () => staleErrors({ taskId: task, toUserId: person, counterTaskId: counter }),
    send: async (values) => {
      try {
        await createSwap({
          taskId: Number(values.taskId),
          toUserId: Number(values.toUserId),
          ...(values.counterTaskId && { counterTaskId: Number(values.counterTaskId) }),
        });
      } catch (error) {
        if (error instanceof RequestError && error.status !== 400) dataChanged();
        throw error;
      }
      onClose();
      showToast({ message: `Angebot an ${other!.name} geschickt.` });
      dataChanged();
    },
  });

  return (
    <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
      <ChoiceField
        label="Deine Aufgabe"
        name="taskId"
        choice={task}
        error={fieldErrors.taskId}
        data-autofocus
      />
      <ChoiceField
        label="An wen?"
        name="toUserId"
        choice={person}
        // Ein neuer Empfänger hat andere Aufgaben: Die Gegenleistung beginnt wieder bei „Nichts“.
        onChange={() => counter.choose('')}
        hint={
          other?.away
            ? `${other.name} ist gerade weg. Ein Angebot geht erst, wenn ${other.name} wieder da ist.`
            : undefined
        }
        error={fieldErrors.toUserId}
      />
      <ChoiceField
        label="Im Gegenzug"
        name="counterTaskId"
        choice={counter}
        error={fieldErrors.counterTaskId}
      />
      <p className="wg-meta">
        Die andere Person kann annehmen oder ablehnen. Bis dahin bleibt alles, wie es ist.
      </p>
      <FormAlert message={formError} />
      <div className="wg-dialog__actions">
        <Button variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" busy={busy}>
          Angebot senden
        </Button>
      </div>
    </form>
  );
}

export function SwapDialog({ taskId, onClose }: { taskId?: Id; onClose: () => void }) {
  const { user } = useMember();
  const { wg } = useWg();
  useRefreshWgOnOpen();
  const { data, error, reload, refresh } = useLoad(listTasks);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);
  // Ist das Formular einmal da, bleibt es: Eingaben verschwinden nicht beim Nachladen.
  const [started, setStarted] = useState(false);

  function content() {
    if (!data || !wg) {
      return error === null ? <Skeleton /> : <ErrorState error={error} onRetry={reload} />;
    }
    const others = wg.members.filter((member) => member.id !== user.id);
    const mine = openTasksOf(data.tasks, user.id);
    const text = started ? null : explanation(others, mine);
    if (text) return <p className="wg-muted">{text}</p>;
    if (!started) setStarted(true);
    return (
      <SwapForm list={data} mine={mine} others={others} initialTaskId={taskId} onClose={onClose} />
    );
  }

  return (
    <Dialog title="Tausch anbieten" onClose={onClose}>
      {content()}
    </Dialog>
  );
}
