/* Herausfordern: Gegner, Einsatz, drei Züge (US-F3-1). */
import { createDuel } from "../../api/duels";
import type { Id, Member, TaskList } from "../../api/types";
import { dataChanged } from "../../lib/changes";
import { useMember } from "../../lib/session";
import {
  staleErrors,
  useHeldChoice,
  type Option,
} from "../../lib/useHeldChoice";
import { useSubmit } from "../../lib/useSubmit";
import { useWg } from "../../lib/wg";
import { Button } from "../Button";
import { ChoiceField } from "../ChoiceField";
import { FormAlert } from "../Field";
import { useToast } from "../toastContext";
import {
  DuelDialogFrame,
  openTasksOf,
  sendDuel,
  stakeOptions,
} from "./DuelDialogFrame";
import { MovePicker, missingMoves, movesFrom } from "./MovePicker";

const opponentOptions = (members: Member[]): Option[] =>
  members.map((member) => ({
    value: String(member.id),
    label: member.name,
    note: member.away ? " (gerade weg)" : "",
    disabled: member.away,
  }));

const awayMessage = (member: Member | undefined) =>
  member?.away
    ? `${member.name} ist gerade weg und kann deinen Einsatz nicht übernehmen. Wähle jemand anderen oder warte.`
    : undefined;

interface FormProps {
  list: TaskList;
  others: Member[];
  initialTaskId?: Id;
  onClose: () => void;
}

function useChallengeChoices({
  list,
  others,
  initialTaskId,
}: Omit<FormProps, "onClose">) {
  const { user } = useMember();
  const first = others.find((member) => !member.away);
  const opponent = useHeldChoice(
    opponentOptions(others),
    first && String(first.id),
  );
  const stake = useHeldChoice(
    stakeOptions(openTasksOf(list, user.id), list.today),
    initialTaskId === undefined ? undefined : String(initialTaskId),
  );
  const chosen = others.find((member) => String(member.id) === opponent.value);
  return { opponent, stake, chosen };
}

function ChallengeForm(props: FormProps) {
  const { onClose } = props;
  const showToast = useToast();
  const { opponent, stake, chosen } = useChallengeChoices(props);
  const away = awayMessage(chosen);

  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit({
    validate: (values) => ({
      ...missingMoves(values),
      ...staleErrors({ opponentId: opponent, stakeTaskId: stake }),
      ...(away && { opponentId: away }),
    }),
    send: async (values) => {
      await sendDuel(() =>
        createDuel({
          opponentId: Number(opponent.value),
          stakeTaskId: Number(stake.value),
          moves: movesFrom(values),
        }),
      );
      onClose();
      showToast({
        message: `${chosen!.name} ist herausgefordert. Deine Züge bleiben geheim.`,
      });
      dataChanged();
    },
  });

  return (
    <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
      <ChoiceField
        label="Gegen wen?"
        name="opponentId"
        choice={opponent}
        error={away ?? fieldErrors.opponentId}
        data-autofocus
      />
      <ChoiceField
        label="Dein Einsatz"
        name="stakeTaskId"
        choice={stake}
        error={fieldErrors.stakeTaskId}
      />
      <MovePicker errors={fieldErrors} />
      <p className="wg-meta">
        Deine Züge bleiben geheim, bis die andere Person gespielt hat. Gewinnst
        du, übernimmt sie deinen Einsatz.
      </p>
      <FormAlert message={fieldErrors.moves ?? formError} />
      <div className="wg-dialog__actions">
        <Button variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" variant="accent" busy={busy}>
          Herausfordern
        </Button>
      </div>
    </form>
  );
}

export function ChallengeDialog({
  taskId,
  onClose,
}: {
  taskId?: Id;
  onClose: () => void;
}) {
  const { user } = useMember();
  const { wg } = useWg();
  const others = wg?.members.filter((member) => member.id !== user.id);

  function explain(list: TaskList): string | null {
    if (!others)
      return "Deine WG wird noch geladen. Versuche es gleich noch einmal.";
    if (others.length === 0) {
      return "Du bist noch allein in der WG. Lade zuerst Mitbewohner ein, den Code findest du auf „Mein Plan“.";
    }
    if (openTasksOf(list, user.id).length === 0) {
      return "Du brauchst eine offene Aufgabe als Einsatz. Gerade hast du keine.";
    }
    return others.every((member) => member.away)
      ? "Gerade sind alle anderen weg. Herausfordern geht wieder, wenn jemand zurück ist."
      : null;
  }

  return (
    <DuelDialogFrame title="Herausfordern" onClose={onClose} explain={explain}>
      {(list) => (
        <ChallengeForm
          list={list}
          others={others ?? []}
          initialTaskId={taskId}
          onClose={onClose}
        />
      )}
    </DuelDialogFrame>
  );
}
