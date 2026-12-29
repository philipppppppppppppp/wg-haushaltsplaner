/* „Duelle“: offene Herausforderungen, Spiele, Verlauf (US-F3-1 bis US-F3-5). */
import type { ReactNode } from 'react';
import { listDuels } from '../../api/duels';
import { listTasks } from '../../api/tasks';
import type { DuelList, UnresolvedDuel } from '../../api/types';
import { Button } from '../../components/Button';
import { DuelRequest } from '../../components/duel/DuelRequest';
import { GAMES, type GameEntry } from '../../components/duel/games/registry';
import { useDuelDialogs } from '../../components/duel/useDuelDialogs';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { ErrorState, Skeleton } from '../../components/States';
import { useOnDataChange } from '../../lib/changes';
import { useDuelActions } from '../../lib/useDuelActions';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { History, Outgoing } from './DuelLists';

/** Die Duellliste nennt kein „heute“; das kommt mit der Aufgabenliste vom Server. */
async function loadDuels() {
  const [duels, tasks] = await Promise.all([listDuels(), listTasks()]);
  return { duels, today: tasks.today };
}

function Games({ onOpen }: { onOpen: (game: GameEntry) => void }) {
  return (
    <ul className="wg-games">
      {GAMES.map((game) => (
        <li key={game.id}>
          <button type="button" className="wg-game-tile" onClick={() => onOpen(game)}>
            <img
              className="wg-photo"
              src={game.photo}
              alt={game.photoAlt}
              width="720"
              height="540"
              loading="lazy"
              decoding="async"
            />
            <span className="wg-game-tile__name">{game.name}</span>
            <span className="wg-meta">{game.text}</span>
          </button>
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

type Dialogs = ReturnType<typeof useDuelDialogs>;

interface ListsProps {
  duels: DuelList;
  today: string;
  dialogs: Dialogs;
}

function Incoming({ duels, onPlay }: { duels: UnresolvedDuel[]; onPlay: Dialogs['play'] }) {
  const actions = useDuelActions();
  if (duels.length === 0) return null;
  return (
    <Section title="Für dich offen">
      <ul className="wg-list">
        {duels.map((duel) => (
          <DuelRequest key={duel.id} duel={duel} actions={actions} onPlay={onPlay} />
        ))}
      </ul>
    </Section>
  );
}

function Lists({ duels, today, dialogs }: ListsProps) {
  const actions = useDuelActions();
  return (
    <>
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
  const { data, error, loading, reload, refresh } = useLoad(loadDuels, true);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);
  const dialogs = useDuelDialogs();
  // Liegt eine Herausforderung offen, ist „Spielen“ der eine Hauptknopf.
  const waiting = (data?.duels.incoming.length ?? 0) > 0;

  return (
    <>
      <PageHeader
        title="Duelle"
        backToMore
        text="Spielt um eine Aufgabe: Wer gewinnt, gibt den eigenen Einsatz an die andere Person ab."
        actions={
          <Button variant={waiting ? 'secondary' : 'accent'} onClick={() => dialogs.challenge()}>
            <Icon name="duel" />
            Herausfordern
          </Button>
        }
      />
      {data && <Incoming duels={data.duels.incoming} onPlay={dialogs.play} />}
      <Section title="Spiele">
        <Games onOpen={dialogs.showGame} />
      </Section>
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && <Lists duels={data.duels} today={data.today} dialogs={dialogs} />}
      {dialogs.dialog}
    </>
  );
}
