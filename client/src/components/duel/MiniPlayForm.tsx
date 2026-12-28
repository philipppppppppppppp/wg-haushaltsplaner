/*
 * Ein Minispiel annehmen: Einsatz wählen, spielen, dann geht das Ergebnis von selbst ab.
 * Klappt das nicht, bleibt es stehen und lässt sich erneut abschicken (US-F3-5).
 */
import { useEffect, useRef, useState } from 'react';
import { RequestError } from '../../api/client';
import { playDuel } from '../../api/duels';
import type { TaskList } from '../../api/types';
import { dataChanged } from '../../lib/changes';
import { useMember } from '../../lib/session';
import { staleErrors, useHeldChoice } from '../../lib/useHeldChoice';
import { useSubmit } from '../../lib/useSubmit';
import { Button } from '../Button';
import { ChoiceField } from '../ChoiceField';
import { FormAlert } from '../Field';
import {
  logRejected,
  openTasksOf,
  sendDuel,
  stakeOptions,
  UNREADABLE_MESSAGE,
} from './DuelDialogFrame';
import { GameFrame } from './games/GameFrame';
import type { MiniGameEntry } from './games/registry';
import { clearGame, duelKey, loadGame } from './games/storage';
import { ChallengerStake, type PlayProps } from './playProps';
import { Score } from './Score';
import { useFocusSubmit } from './useFocusSubmit';

function useMiniPlay({ duel, list, onPlayed }: PlayProps & { list: TaskList }) {
  const { user } = useMember();
  const stake = useHeldChoice(stakeOptions(openTasksOf(list, user.id), list.today));
  const key = duelKey(duel.id);
  const [result, setResult] = useState(() => {
    const saved = loadGame(key);
    return saved?.done ? saved : null;
  });
  const [playing, setPlaying] = useState(false);
  /** Gleich nach dem Spielen abschicken, sobald das Ergebnis im Formular steht. */
  const sendNow = useRef(false);

  const form = useSubmit({
    validate: () => staleErrors({ stakeTaskId: stake }),
    send: async () => {
      if (!result) return setPlaying(true);
      const body = { stakeTaskId: Number(stake.value), log: result.log };
      const finished = await sendDuel(() => playDuel(duel.id, body)).catch((error: unknown) => {
        if (!logRejected(error)) throw error;
        // Das gespeicherte Protokoll taugt nicht: verwerfen, dieselbe Startlage neu spielen.
        clearGame(key);
        setResult(null);
        throw new RequestError(error.status, error.code, UNREADABLE_MESSAGE);
      });
      clearGame(key);
      onPlayed(finished);
      dataChanged();
    },
  });

  const { formRef } = form;
  useEffect(() => {
    if (!sendNow.current || !result) return;
    sendNow.current = false;
    formRef.current?.requestSubmit();
  }, [result, formRef]);

  function finish(log: string, score: number) {
    setResult({ log, score, done: true });
    setPlaying(false);
    sendNow.current = true;
  }

  const { onSubmit, busy, fieldErrors, formError } = form;
  const view = { onSubmit, busy, fieldErrors, formError, stake, key, result, playing, finish };
  return { formRef, view };
}

export function MiniPlayForm(props: PlayProps & { list: TaskList; game: MiniGameEntry }) {
  const { duel, game, onClose } = props;
  const { formRef: ref, view: play } = useMiniPlay(props);
  const { result, busy, formError } = play;
  useFocusSubmit(ref, play, result !== null || formError !== null);
  useEffect(() => game.preload?.(), [game]);

  return (
    <>
      <form className="wg-form" ref={ref} onSubmit={play.onSubmit} noValidate>
        {result ? <Score points={result.score} /> : <ChallengerStake duel={duel} />}
        <ChoiceField
          label="Dein Einsatz"
          name="stakeTaskId"
          choice={play.stake}
          error={play.fieldErrors.stakeTaskId}
          data-autofocus
        />
        {!result && (
          <p className="wg-meta">
            {game.name}: Du spielst dieselbe Startlage wie {duel.challenger.name}. Danach wird
            sofort ausgewertet.
          </p>
        )}
        <FormAlert message={formError} />
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose}>
            {result ? 'Später' : 'Abbrechen'}
          </Button>
          <Button type="submit" variant="accent" busy={busy}>
            {result ? 'Erneut abschicken' : 'Spielen'}
          </Button>
        </div>
      </form>
      {play.playing && (
        <GameFrame
          game={game}
          seed={duel.seed!}
          storageKey={play.key}
          onLeave={() => {}}
          onFinish={play.finish}
        />
      )}
    </>
  );
}
