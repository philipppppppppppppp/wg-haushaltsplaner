/* Eine Aufgabe im WG-Plan (AK-F1-4a, 4c, 5a). */
import type { Task } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { Button, IconButton } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { DueText } from '../../components/task/DueText';
import { daysBetween, intervalLabel } from '../../lib/format';
import { useMember } from '../../lib/session';

export interface TaskActions {
  complete: (task: Task) => void;
  edit: (task: Task) => void;
  togglePause: (task: Task) => void;
  remove: (task: Task) => void;
}

interface Props {
  task: Task;
  today: string;
  busy: boolean;
  actions: TaskActions;
  /** id des Hinweises, warum „Löschen“ gesperrt ist. */
  adminHintId: string;
}

function Assignee({ task, today }: { task: Task; today: string }) {
  const { user } = useMember();
  return (
    <div className="wg-person">
      <Avatar person={task.assignee} />
      <div className="wg-person__text">
        <b>{task.assignee.id === user.id ? 'Du' : task.assignee.name}</b>
        <span className="wg-meta">
          {task.paused ? 'pausiert' : <DueText dueDate={task.dueDate} today={today} />}
        </span>
      </div>
      {task.assigneeAway && <Chip>weg</Chip>}
    </div>
  );
}

export function TaskCard({ task, today, busy, actions, adminHintId }: Props) {
  const { user, isAdmin } = useMember();
  const mine = task.assignee.id === user.id;
  const pause = task.paused ? 'fortsetzen' : 'pausieren';
  // Hervorgehoben nur, was heute dran oder überfällig ist.
  const due = daysBetween(today, task.dueDate) <= 0;
  return (
    <li className={task.paused ? 'wg-task is-paused' : 'wg-task'}>
      <div className="wg-task__head">
        <h2>{task.title}</h2>
        <Chip>{intervalLabel(task.intervalDays)}</Chip>
      </div>
      <Assignee task={task} today={today} />
      {mine && !task.paused && (
        <div className="wg-task__done">
          <Button
            small
            variant={due ? 'primary' : 'secondary'}
            busy={busy}
            onClick={() => actions.complete(task)}
            aria-label={`${task.title} erledigt`}
          >
            Erledigt
          </Button>
        </div>
      )}
      {task.upcoming.length > 0 && (
        <p className="wg-meta wg-task__next">
          Danach {task.upcoming.map((person) => person.name).join(', ')}
        </p>
      )}
      <div className="wg-task__tools">
        <IconButton icon="edit" label={`${task.title} bearbeiten`} onClick={() => actions.edit(task)} />
        <IconButton
          icon={task.paused ? 'play' : 'pause'}
          label={`${task.title} ${pause}`}
          disabled={busy}
          onClick={() => actions.togglePause(task)}
        />
        <IconButton
          icon="trash"
          label={`${task.title} löschen`}
          disabled={!isAdmin}
          aria-describedby={isAdmin ? undefined : adminHintId}
          onClick={() => actions.remove(task)}
        />
      </div>
    </li>
  );
}
