/* Herausfordern (US-F3-1, US-F3-4): wann es geht, und das Formular dazu. */
import type { Id, TaskList } from '../../api/types';
import { useMember } from '../../lib/session';
import { useWg } from '../../lib/wg';
import { ChallengeForm } from './ChallengeForm';
import { DuelDialogFrame, openTasksOf } from './DuelDialogFrame';

interface Props {
  taskId?: Id;
  gameId?: string;
  onClose: () => void;
}

export function ChallengeDialog({ taskId, gameId, onClose }: Props) {
  const { user } = useMember();
  const { wg } = useWg();
  const others = wg?.members.filter((member) => member.id !== user.id);

  function explain(list: TaskList): string | null {
    if (!others) return 'Deine WG wird noch geladen. Versuche es gleich noch einmal.';
    if (others.length === 0) {
      return 'Du bist noch allein in der WG. Lade zuerst Mitbewohner ein, den Code findest du auf „Mein Plan“.';
    }
    if (openTasksOf(list, user.id).length === 0) {
      return 'Du brauchst eine offene Aufgabe als Einsatz. Gerade hast du keine.';
    }
    return others.every((member) => member.away)
      ? 'Gerade sind alle anderen weg. Herausfordern geht wieder, wenn jemand zurück ist.'
      : null;
  }

  return (
    <DuelDialogFrame title="Herausfordern" onClose={onClose} explain={explain}>
      {(list) => (
        <ChallengeForm
          list={list}
          others={others ?? []}
          initialTaskId={taskId}
          initialGameId={gameId}
          onClose={onClose}
        />
      )}
    </DuelDialogFrame>
  );
}
