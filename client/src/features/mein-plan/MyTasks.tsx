/* Meine offenen Aufgaben mit Abhaken (AK-F1-2a, 3a). */
import { Link } from 'react-router';
import type { Id, Overview, Task } from '../../api/types';
import { Button, IconButton } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { EmptyState } from '../../components/States';
import { DueText } from '../../components/task/DueText';
import { intervalLabel } from '../../lib/format';
import { useComplete } from '../../lib/useComplete';
import { groupByDue } from './plan';

interface RowProps {
  task: Task;
  today: string;
  busy: boolean;
  onComplete: () => void;
  onSwap: () => void;
  onDuel: () => void;
}

function TaskRow({ task, today, busy, onComplete, onSwap, onDuel }: RowProps) {
  return (
    <li className={busy ? 'wg-item is-leaving' : 'wg-item'}>
      <button
        type="button"
        className={busy ? 'wg-check is-checked' : 'wg-check'}
        aria-label={`${task.title} als erledigt markieren`}
        aria-busy={busy || undefined}
        disabled={busy}
        onClick={onComplete}
      >
        <Icon name="check" />
      </button>
      <div className="wg-item__text">
        <span className="wg-item__title">{task.title}</span>
        <span className="wg-meta">
          <DueText dueDate={task.dueDate} today={today} /> · {intervalLabel(task.intervalDays)}
        </span>
      </div>
      <div className="wg-item__actions">
        <IconButton icon="swap" label={`${task.title} tauschen`} onClick={onSwap} />
        <IconButton icon="duel" label={`Um ${task.title} duellieren`} onClick={onDuel} />
      </div>
    </li>
  );
}

function NoTasks({ wgHasTasks, onCreate }: { wgHasTasks: boolean; onCreate: () => void }) {
  if (wgHasTasks) {
    return <EmptyState title="Alles erledigt" text="Gerade steht nichts für dich an." />;
  }
  return (
    <EmptyState
      title="Noch keine Aufgaben"
      text="Lege die erste wiederkehrende Aufgabe an, z. B. Bad putzen oder Müll rausbringen."
      action={
        <Button onClick={onCreate}>
          <Icon name="plus" />
          Erste Aufgabe anlegen
        </Button>
      }
    />
  );
}

interface Props {
  overview: Overview;
  onSwap: (taskId: Id) => void;
  onCreate: () => void;
  onDuel: (taskId: Id) => void;
}

export function MyTasks({ overview, onSwap, onCreate, onDuel }: Props) {
  const { complete, isBusy } = useComplete();
  const { myTasks, today } = overview;
  return (
    <section className="wg-section">
      <div className="wg-section-head">
        <h2>Meine Aufgaben</h2>
        <Link className="wg-link" to="/wg-plan">
          Ganzer WG-Plan
        </Link>
      </div>
      {myTasks.length === 0 ? (
        <NoTasks wgHasTasks={overview.wgTaskCount > 0} onCreate={onCreate} />
      ) : (
        <div className="wg-stack">
          {groupByDue(myTasks, today).map((group) => (
            <div key={group.title} className="wg-stack">
              <h3>{group.title}</h3>
              <ul className="wg-list">
                {group.tasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    today={today}
                    busy={isBusy(task)}
                    onComplete={() => void complete(task)}
                    onSwap={() => onSwap(task.id)}
                    onDuel={() => onDuel(task.id)}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
