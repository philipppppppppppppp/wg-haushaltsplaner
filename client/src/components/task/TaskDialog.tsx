/* Aufgabe anlegen oder bearbeiten (US-F1-1). */
import { useState } from 'react';
import { RequestError } from '../../api/client';
import { createTask, updateTask } from '../../api/tasks';
import type { IntervalDays, IsoDate, Task, TaskInput, TaskPatch } from '../../api/types';
import { dataChanged } from '../../lib/changes';
import { INTERVALS } from '../../lib/format';
import { choiceNote, useKeepSelected, type Choice } from '../../lib/useKeepSelected';
import { useMember } from '../../lib/session';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';
import { useRefreshWgOnOpen, useWg } from '../../lib/wg';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { Field, FormAlert, SelectField } from '../Field';
import { useToast } from '../toastContext';

type Values = { title: string; intervalDays: string; dueDate: string; assigneeId: string };

function validate({ title, dueDate }: Values): FieldErrors {
  const errors: FieldErrors = {};
  const length = title.trim().length;
  if (length === 0) errors.title = 'Gib der Aufgabe einen Namen, zum Beispiel „Bad putzen“.';
  if (length > 60) errors.title = 'Kürze den Namen auf höchstens 60 Zeichen.';
  if (!dueDate) errors.dueDate = 'Wähle ein gültiges Datum.';
  return errors;
}

function toInput(values: Values): TaskInput {
  return {
    title: values.title.trim(),
    intervalDays: Number(values.intervalDays) as IntervalDays,
    dueDate: values.dueDate,
    ...(values.assigneeId && { assigneeId: Number(values.assigneeId) }),
  };
}

/** Nur Geändertes senden: Sonst überschriebe „Speichern“, was inzwischen rotiert ist. */
function changes(task: Task, input: TaskInput): TaskPatch {
  const before: TaskInput = { ...task, assigneeId: task.assignee.id };
  return Object.fromEntries(
    Object.entries(input).filter(([key, value]) => before[key as keyof TaskInput] !== value),
  );
}

function MemberOptions({ members, me }: { members: readonly Choice[]; me: number }) {
  return members.map((member) => (
    <option key={member.id} value={member.id}>
      {member.id === me ? 'Ich' : member.name}
      {choiceNote(member)}
    </option>
  ));
}

interface Props {
  /** Ohne Aufgabe wird eine neue angelegt. */
  task?: Task;
  today: IsoDate;
  onClose: () => void;
}

type FieldProps = Pick<Props, 'task' | 'today'> & { errors: FieldErrors };

function TaskFields({ task, today, errors }: FieldProps) {
  return (
    <>
      <Field
        label="Was ist zu tun?"
        name="title"
        maxLength={60}
        defaultValue={task?.title}
        placeholder="z. B. Bad putzen"
        error={errors.title}
        data-autofocus
      />
      <div className="wg-fields">
        <SelectField
          label="Wie oft?"
          name="intervalDays"
          defaultValue={task?.intervalDays ?? 7}
          error={errors.intervalDays}
        >
          {INTERVALS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <Field
          label={task ? 'Nächstes Mal fällig' : 'Erstmals fällig'}
          name="dueDate"
          type="date"
          defaultValue={task?.dueDate ?? today}
          error={errors.dueDate}
        />
      </div>
    </>
  );
}

function AssigneeField({ task, errors }: Omit<FieldProps, 'today'>) {
  const { user } = useMember();
  const { wg } = useWg();
  const [chosen, setChosen] = useState<number | null>(task?.assignee.id ?? null);
  const members = useKeepSelected(wg?.members ?? [], chosen, task?.assignee);
  return (
    <SelectField
      label={task ? 'Zuständig' : 'Wer fängt an?'}
      name="assigneeId"
      value={chosen ?? ''}
      onChange={(event) => setChosen(Number(event.target.value) || null)}
      error={errors.assigneeId}
    >
      {!task && <option value="">Automatisch: wer am wenigsten hat</option>}
      <MemberOptions members={members} me={user.id} />
    </SelectField>
  );
}

/** Speichert und liefert die Meldung dazu; null, wenn nichts geändert wurde. */
function useSaveTask(task: Task | undefined) {
  const { user } = useMember();
  return async (input: TaskInput): Promise<string | null> => {
    if (!task) {
      const created = await createTask(input);
      const first = created.assignee.id === user.id ? 'du' : created.assignee.name;
      return `„${created.title}“ angelegt. Zuerst dran: ${first}.`;
    }
    const patch = changes(task, input);
    if (Object.keys(patch).length === 0) return null;
    await updateTask(task.id, patch);
    return 'Gespeichert.';
  };
}

const GONE_PERSON = 'Diese Person ist nicht mehr in der WG. Wähle jemand anderen.';
const GONE_ON_EDIT =
  'Nicht gespeichert: Die Aufgabe oder die gewählte Person gibt es nicht mehr. Die Ansicht wurde neu geladen.';

const isGone = (error: unknown): error is RequestError =>
  error instanceof RequestError && error.status === 404;

export function TaskDialog({ task, today, onClose }: Props) {
  const { refresh: refreshWg } = useWg();
  useRefreshWgOnOpen();
  const save = useSaveTask(task);
  const showToast = useToast();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate,
    send: async (values) => {
      let message: string | null;
      try {
        message = await save(toInput(values));
      } catch (error) {
        if (!isGone(error)) throw error;
        refreshWg();
        // Beim Anlegen kann nur die Person fehlen: Eingaben behalten und neu wählen lassen.
        if (!task) throw new RequestError(error.status, error.code, GONE_PERSON);
        // Beim Bearbeiten ist das Formular überholt: schließen und erklären.
        message = GONE_ON_EDIT;
      }
      onClose();
      if (message) showToast({ message });
      dataChanged();
    },
  });

  return (
    <Dialog title={task ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'} onClose={onClose}>
      <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
        <TaskFields task={task} today={today} errors={fieldErrors} />
        <AssigneeField task={task} errors={fieldErrors} />
        <FormAlert message={formError} />
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose}>
            Abbrechen
          </Button>
          <Button type="submit" busy={busy}>
            {task ? 'Speichern' : 'Aufgabe anlegen'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
