/*
 * Spiel, Gegner, Einsatz. Danach bei Schere, Stein, Papier die Züge; bei einem Minispiel erst
 * spielen, dann mit demselben Formular abschicken.
 */
import { useEffect, useState } from 'react';
import { RequestError } from '../../api/client';
import { createDuel } from '../../api/duels';
import type { Id, Member, TaskList } from '../../api/types';
import { dataChanged } from '../../lib/changes';
import { useMember } from '../../lib/session';
import { staleErrors, useHeldChoice, type Option } from '../../lib/useHeldChoice';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';
import { Button } from '../Button';
import { ChoiceField } from '../ChoiceField';
import { FormAlert } from '../Field';
import { useToast } from '../toastContext';
import { logRejected, openTasksOf, sendDuel, stakeOptions } from './DuelDialogFrame';
import { GamePicker } from './GamePicker';
import { GameFrame } from './games/GameFrame';
import { findGame, GAMES, type MiniGameEntry } from './games/registry';
import { runKey } from './games/storage';
import { MovePicker, missingMoves, movesFrom } from './MovePicker';
import { Score } from './Score';
import { useChallengeRun, type Round } from './useChallengeRun';
import { useFocusSubmit } from './useFocusSubmit';

const opponentOptions = (members: Member[]): Option[] =>
  members.map((member) => ({
    value: String(member.id),
    label: member.name,
    note: member.away ? ' (gerade weg)' : '',
    disabled: member.away,
  }));

const awayMessage = (member: Member | undefined) =>
  member?.away
    ? `${member.name} ist gerade weg und kann deinen Einsatz nicht übernehmen. Wähle jemand anderen oder warte.`
    : undefined;

interface Props {
  list: TaskList;
  others: Member[];
  initialTaskId?: Id;
  initialGameId?: string;
  onClose: () => void;
}

function useChallengeChoices({ list, others, initialTaskId }: Props) {
  const { user } = useMember();
  const first = others.find((member) => !member.away);
  const opponent = useHeldChoice(opponentOptions(others), first && String(first.id));
  const stake = useHeldChoice(
    stakeOptions(openTasksOf(list, user.id), list.today),
    initialTaskId === undefined ? undefined : String(initialTaskId),
  );
  const chosen = others.find((member) => String(member.id) === opponent.value);
  return { opponent, stake, chosen };
}

function useChallenge(props: Props) {
  const showToast = useToast();
  const [gameId, setGameId] = useState<string>(props.initialGameId ?? GAMES[0]!.id);
  const game = findGame(gameId)!;
  const mini: MiniGameEntry | null = game.Component ? game : null;
  const choices = useChallengeChoices(props);
  const run = useChallengeRun();
  const { opponent, stake, chosen } = choices;
  const away = awayMessage(chosen);

  function validate(values: Record<string, string>): FieldErrors {
    return {
      ...(!mini && missingMoves(values)),
      ...staleErrors({ opponentId: opponent, stakeTaskId: stake }),
      ...(away && { opponentId: away }),
    };
  }

  function done(message: string) {
    props.onClose();
    showToast({ message: `${chosen!.name} ist herausgefordert. ${message}` });
    dataChanged();
  }

  async function send(values: Record<string, string>) {
    const to = { opponentId: Number(opponent.value), stakeTaskId: Number(stake.value) };
    if (!mini) {
      await sendDuel(() => createDuel({ ...to, moves: movesFrom(values) }));
      return done('Deine Züge bleiben geheim.');
    }
    const { round } = run;
    if (!round?.result) return run.start(mini);
    const { log } = round.result;
    try {
      await sendDuel(() =>
        createDuel({ ...to, runId: round.runId, ...(log !== undefined && { log }) }),
      );
    } catch (error) {
      if (!logRejected(error)) throw error;
      throw new RequestError(error.status, error.code, await run.reload(mini, round.runId));
    }
    run.clear(round.runId);
    done('Dein Ergebnis bleibt geheim.');
  }

  const { formRef, ...form } = useSubmit({ validate, send });
  useEffect(() => mini?.preload?.(), [mini]);
  const round = mini ? run.round : null;
  const name = chosen?.name ?? '';
  const view = { ...choices, ...form, away, mini, gameId, setGameId, run, round, name };
  return { formRef, view };
}

/** Ohne Protokoll kennt der Server das Ergebnis schon: Die Startlage ist gespielt. */
function Standing({ points }: { points: number }) {
  return (
    <p className="wg-note">
      Dein Ergebnis von {points} {points === 1 ? 'Punkt' : 'Punkten'} gilt noch, du spielst nicht
      neu.
    </p>
  );
}

function Played({ round, name }: { round: Round; name: string }) {
  const { points, log } = round.result!;
  return (
    // Am flachen Bildschirm steht der Dialog noch unten beim Knopf: das Ergebnis zeigen.
    <div className="wg-stack" ref={(box) => box?.scrollIntoView?.({ block: 'nearest' })}>
      {log === undefined ? <Standing points={points} /> : <Score points={points} />}
      <p>
        {name} spielt dieselbe Startlage und sieht dein Ergebnis erst danach. Gewinnst du, übernimmt{' '}
        {name} deinen Einsatz.
      </p>
    </div>
  );
}

interface ChoicesProps {
  challenge: ReturnType<typeof useChallenge>['view'];
}

function Choices({ challenge }: ChoicesProps) {
  const { opponent, stake, away, mini, fieldErrors } = challenge;
  return (
    <>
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
      {!mini && <MovePicker errors={fieldErrors} />}
    </>
  );
}

const HINTS = {
  mini: 'Du spielst zuerst. Gewinnst du, übernimmt die andere Person deinen Einsatz.',
  moves:
    'Deine Züge bleiben geheim, bis die andere Person gespielt hat. Gewinnst du, übernimmt sie deinen Einsatz.',
};

function submitLabel(mini: boolean, played: boolean, name: string): string {
  if (!mini) return 'Herausfordern';
  return played ? `An ${name} schicken` : 'Spielen';
}

interface ActionsProps {
  busy: boolean;
  played: boolean;
  label: string;
  onClose: () => void;
}

function Actions({ busy, played, label, onClose }: ActionsProps) {
  return (
    <div className="wg-dialog__actions">
      <Button variant="ghost" onClick={onClose}>
        {played ? 'Später' : 'Abbrechen'}
      </Button>
      <Button type="submit" variant="accent" busy={busy}>
        {label}
      </Button>
    </div>
  );
}

export function ChallengeForm(props: Props) {
  const { formRef, view: challenge } = useChallenge(props);
  const { mini, run, round, name, fieldErrors, busy } = challenge;
  const played = round?.result != null;
  useFocusSubmit(formRef, challenge, played || challenge.formError !== null);

  return (
    <>
      <form className="wg-form" ref={formRef} onSubmit={challenge.onSubmit} noValidate>
        {played ? (
          <Played round={round!} name={name} />
        ) : (
          <GamePicker value={challenge.gameId} onChange={challenge.setGameId} />
        )}
        <Choices challenge={challenge} />
        {!played && <p className="wg-meta">{mini ? HINTS.mini : HINTS.moves}</p>}
        <FormAlert message={fieldErrors.moves ?? challenge.formError} />
        <Actions
          busy={busy}
          played={played}
          label={submitLabel(mini !== null, played, name)}
          onClose={props.onClose}
        />
      </form>
      {mini && round && !played && (
        <GameFrame
          game={mini}
          seed={round.seed}
          storageKey={runKey(round.runId)}
          onLeave={() => {}}
          onFinish={run.finish}
        />
      )}
    </>
  );
}
