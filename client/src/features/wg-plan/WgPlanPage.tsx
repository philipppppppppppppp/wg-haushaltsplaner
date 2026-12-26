/* „WG-Plan“: alle Aufgaben der WG (US-F1-4, US-F1-5). */
import { useId, useState } from 'react';
import { listTasks } from '../../api/tasks';
import type { Task, TaskList } from '../../api/types';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { Segment } from '../../components/Segment';
import { EmptyState, ErrorState, Skeleton } from '../../components/States';
import { TaskDialog } from '../../components/task/TaskDialog';
import { useOnDataChange } from '../../lib/changes';
import { useMember } from '../../lib/session';
import { useComplete } from '../../lib/useComplete';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useWg } from '../../lib/wg';
import { filterTasks, FILTERS, type Filter } from './filter';
import { TaskCard, type TaskActions } from './TaskCard';
import { useTaskAdmin } from './useTaskAdmin';

function AwayNote() {
  const { wg } = useWg();
  const away = wg?.members.filter((member) => member.away) ?? [];
  if (away.length === 0) return null;
  return (
    <p className="wg-note">
      <Icon name="anw" />
      <span className="wg-note__text">
        Gerade weg: <b>{away.map((member) => member.name).join(', ')}</b>. Wer weg ist, bekommt in
        der Zeit keine Aufgaben.
      </span>
    </p>
  );
}

type Open = { kind: 'form'; task?: Task } | { kind: 'delete'; task: Task } | null;

/** „9 Aufgaben rotieren automatisch …“ unter der Überschrift. */
function Intro({ tasks, adminHintId }: { tasks: Task[]; adminHintId: string }) {
  const { isAdmin } = useMember();
  const active = tasks.filter((task) => !task.paused).length;
  return (
    <>
      {active === 1 ? '1 Aufgabe rotiert' : `${active} Aufgaben rotieren`} automatisch. Wer weg
      ist, wird übersprungen.
      {!isAdmin && <span id={adminHintId}> Löschen dürfen nur Admins.</span>}
    </>
  );
}

interface TasksProps {
  list: TaskList;
  adminHintId: string;
  onOpen: (open: Open) => void;
}

function Tasks({ list, adminHintId, onOpen }: TasksProps) {
  const { user } = useMember();
  const [filter, setFilter] = useState<Filter>('all');
  const { complete, isBusy } = useComplete();
  const admin = useTaskAdmin();
  const actions: TaskActions = {
    complete: (task) => void complete(task),
    edit: (task) => onOpen({ kind: 'form', task }),
    togglePause: (task) => void admin.togglePause(task),
    remove: (task) => onOpen({ kind: 'delete', task }),
  };
  const shown = filterTasks(list.tasks, filter, user.id);

  return (
    <>
      <AwayNote />
      <Segment label="Aufgaben filtern" options={FILTERS} value={filter} onChange={setFilter} />
      <div className="wg-section">
        {shown.length === 0 ? (
          <NoTasks filtered={list.tasks.length > 0} onCreate={() => onOpen({ kind: 'form' })} />
        ) : (
          <ul className="wg-tasks">
            {shown.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                today={list.today}
                busy={isBusy(task) || admin.isBusy(task)}
                actions={actions}
                adminHintId={adminHintId}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function NoTasks({ filtered, onCreate }: { filtered: boolean; onCreate: () => void }) {
  if (filtered) {
    return <EmptyState title="Nichts in diesem Filter" text="Wähle „Alle“, um alles zu sehen." />;
  }
  return (
    <EmptyState
      title="Noch keine Aufgaben"
      text="Lege wiederkehrende Aufgaben an. Die App verteilt sie reihum an alle, die da sind."
      action={<Button onClick={onCreate}>Erste Aufgabe anlegen</Button>}
    />
  );
}

function Dialogs(props: { open: Open; today?: string; onClose: () => void }) {
  const { open, today, onClose } = props;
  const { remove } = useTaskAdmin();
  if (open?.kind === 'delete') {
    return (
      <ConfirmDialog
        title="Aufgabe löschen?"
        text={`„${open.task.title}“ wird für alle gelöscht.`}
        confirmLabel="Löschen"
        onConfirm={() => remove(open.task)}
        onClose={onClose}
      />
    );
  }
  return open && today ? <TaskDialog task={open.task} today={today} onClose={onClose} /> : null;
}

export default function WgPlanPage() {
  const { data, error, loading, reload, refresh } = useLoad(listTasks);
  useRefreshOnReturn(refresh);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const adminHintId = useId();
  useOnDataChange(reload);

  return (
    <>
      <PageHeader
        title="WG-Plan"
        text={data && <Intro tasks={data.tasks} adminHintId={adminHintId} />}
        actions={
          data && (
            <Button onClick={() => setOpen({ kind: 'form' })}>
              <Icon name="plus" />
              Neue Aufgabe
            </Button>
          )
        }
      />
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && <Tasks list={data} adminHintId={adminHintId} onOpen={setOpen} />}
      <Dialogs open={open} today={data?.today} onClose={close} />
    </>
  );
}
