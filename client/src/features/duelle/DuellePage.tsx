/* „Duelle“: Regeln, offene Herausforderungen, Verlauf (US-F3-1 bis US-F3-3). */
import type { ReactNode } from "react";
import { listDuels } from "../../api/duels";
import { listTasks } from "../../api/tasks";
import type { DuelList } from "../../api/types";
import { Button } from "../../components/Button";
import { DuelRequest } from "../../components/duel/DuelRequest";
import { BEATS, MOVE_LABELS } from "../../components/duel/moves";
import { useDuelDialogs } from "../../components/duel/useDuelDialogs";
import { Icon } from "../../components/Icons";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, Skeleton } from "../../components/States";
import { useOnDataChange } from "../../lib/changes";
import { useDuelActions } from "../../lib/useDuelActions";
import { useLoad } from "../../lib/useLoad";
import { useRefreshOnReturn } from "../../lib/useRefreshOnReturn";
import { History, Outgoing } from "./DuelLists";

/** Die Duellliste nennt kein „heute“; das kommt mit der Aufgabenliste vom Server. */
async function loadDuels() {
  const [duels, tasks] = await Promise.all([listDuels(), listTasks()]);
  return { duels, today: tasks.today };
}

function Rules() {
  return (
    <ul className="wg-card wg-rules" aria-label="Regeln">
      {(["rock", "scissors", "paper"] as const).map((move) => (
        <li key={move} className="wg-rule">
          <span className="wg-rule__icon">
            <Icon name={move} />
          </span>
          <span>
            <b>{MOVE_LABELS[move]}</b>
            <br />
            schlägt {MOVE_LABELS[BEATS[move]]}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="wg-section">
      <div className="wg-section-head">
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

interface ListsProps {
  duels: DuelList;
  today: string;
  dialogs: ReturnType<typeof useDuelDialogs>;
}

function Lists({ duels, today, dialogs }: ListsProps) {
  const actions = useDuelActions();
  return (
    <>
      <Section title="Für dich offen">
        {duels.incoming.length === 0 ? (
          <p className="wg-muted">Gerade fordert dich niemand heraus.</p>
        ) : (
          <ul className="wg-list">
            {duels.incoming.map((duel) => (
              <DuelRequest
                key={duel.id}
                duel={duel}
                actions={actions}
                onPlay={dialogs.play}
              />
            ))}
          </ul>
        )}
      </Section>
      <Section title="Du wartest auf">
        <Outgoing duels={duels.outgoing} today={today} actions={actions} />
      </Section>
      <Section title="Verlauf">
        <History duels={duels.history} today={today} onShow={dialogs.show} />
      </Section>
    </>
  );
}

export default function DuellePage() {
  const { data, error, loading, reload, refresh } = useLoad(loadDuels);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);
  const dialogs = useDuelDialogs();

  return (
    <>
      <PageHeader
        title="Duelle"
        backToMore
        text="Schere, Stein, Papier über drei Runden. Wer mehr Runden gewinnt, gibt seinen Einsatz an die andere Person ab. Ablehnen ist immer okay."
        actions={
          <Button variant="accent" onClick={() => dialogs.challenge()}>
            <Icon name="duel" />
            Herausfordern
          </Button>
        }
      />
      <Rules />
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <Lists duels={data.duels} today={data.today} dialogs={dialogs} />
      )}
      {dialogs.dialog}
    </>
  );
}
