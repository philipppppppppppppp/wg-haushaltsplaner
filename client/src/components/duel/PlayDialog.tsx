/* Herausforderung annehmen: eigener Einsatz und drei Züge (US-F3-2). */
import { playDuel } from "../../api/duels";
import type { FinishedDuel, TaskList, UnresolvedDuel } from "../../api/types";
import { dataChanged } from "../../lib/changes";
import { useMember } from "../../lib/session";
import { staleErrors, useHeldChoice } from "../../lib/useHeldChoice";
import { useSubmit } from "../../lib/useSubmit";
import { Avatar } from "../Avatar";
import { Button } from "../Button";
import { ChoiceField } from "../ChoiceField";
import { FormAlert } from "../Field";
import {
  DuelDialogFrame,
  openTasksOf,
  sendDuel,
  stakeOptions,
} from "./DuelDialogFrame";
import { MovePicker, missingMoves, movesFrom } from "./MovePicker";

interface Props {
  duel: UnresolvedDuel;
  onClose: () => void;
  onPlayed: (result: FinishedDuel) => void;
}

function PlayForm({
  duel,
  list,
  onClose,
  onPlayed,
}: Props & { list: TaskList }) {
  const { user } = useMember();
  const stake = useHeldChoice(
    stakeOptions(openTasksOf(list, user.id), list.today),
  );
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
  const { challenger, challengerStake } = duel;

  return (
    <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
      <div className="wg-note">
        <Avatar person={challenger} size="small" />
        <span>
          Einsatz von {challenger.name}: <b>„{challengerStake.title}“</b>.
          Gewinnst du, gibst du deinen Einsatz ab.
        </span>
      </div>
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

export function PlayDialog(props: Props) {
  const { user } = useMember();
  const explain = (list: TaskList) =>
    openTasksOf(list, user.id).length === 0
      ? "Du brauchst eine offene Aufgabe als Einsatz. Lehne das Duell ab oder warte, bis du wieder eine hast."
      : null;
  return (
    <DuelDialogFrame
      title={`Duell gegen ${props.duel.challenger.name}`}
      onClose={props.onClose}
      explain={explain}
    >
      {(list) => <PlayForm {...props} list={list} />}
    </DuelDialogFrame>
  );
}
