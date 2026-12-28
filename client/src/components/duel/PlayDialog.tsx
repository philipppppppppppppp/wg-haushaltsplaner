/* Herausforderung annehmen: eigener Einsatz, dann Züge wählen oder spielen (US-F3-2, US-F3-5). */
import { playDuel } from '../../api/duels';
import type { TaskList } from '../../api/types';
import { dataChanged } from '../../lib/changes';
import { useMember } from '../../lib/session';
import { staleErrors, useHeldChoice } from '../../lib/useHeldChoice';
import { useSubmit } from '../../lib/useSubmit';
import { Button } from '../Button';
import { ChoiceField } from '../ChoiceField';
import { FormAlert } from '../Field';
import { DuelDialogFrame, openTasksOf, sendDuel, stakeOptions } from './DuelDialogFrame';
import { findGame } from './games/registry';
import { MiniPlayForm } from './MiniPlayForm';
import { ChallengerStake, type PlayProps } from './playProps';
import { MovePicker, missingMoves, movesFrom } from './MovePicker';

function MovesForm({ duel, list, onClose, onPlayed }: PlayProps & { list: TaskList }) {
  const { user } = useMember();
  const stake = useHeldChoice(stakeOptions(openTasksOf(list, user.id), list.today));
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit({
    validate: (values) => ({
      ...missingMoves(values),
      ...staleErrors({ stakeTaskId: stake }),
    }),
    send: async (values) => {
      const result = await sendDuel(() =>
        playDuel(duel.id, {
          stakeTaskId: Number(stake.value),
          moves: movesFrom(values),
        }),
      );
      onPlayed(result);
      dataChanged();
    },
  });

  return (
    <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
      <ChallengerStake duel={duel} />
      <ChoiceField
        label="Dein Einsatz"
        name="stakeTaskId"
        choice={stake}
        error={fieldErrors.stakeTaskId}
        data-autofocus
      />
      <MovePicker errors={fieldErrors} />
      <FormAlert message={fieldErrors.moves ?? formError} />
      <div className="wg-dialog__actions">
        <Button variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" variant="accent" busy={busy}>
          Spielen
        </Button>
      </div>
    </form>
  );
}

export function PlayDialog(props: PlayProps) {
  const { user } = useMember();
  const explain = (list: TaskList) =>
    openTasksOf(list, user.id).length === 0
      ? 'Du brauchst eine offene Aufgabe als Einsatz. Lehne das Duell ab oder warte, bis du wieder eine hast.'
      : null;
  return (
    <DuelDialogFrame
      title={`Duell gegen ${props.duel.challenger.name}`}
      onClose={props.onClose}
      explain={explain}
    >
      {(list) => {
        const game = findGame(props.duel.game);
        return game?.Component ? (
          <MiniPlayForm {...props} list={list} game={game} />
        ) : (
          <MovesForm {...props} list={list} />
        );
      }}
    </DuelDialogFrame>
  );
}
