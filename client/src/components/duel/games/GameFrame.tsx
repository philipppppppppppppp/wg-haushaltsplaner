/* Bildschirmfüllender Rahmen für alle Minispiele: Leiste mit Name, Punkten, Rest und „Beenden“. */
import { Suspense, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from '../../Button';
import { ConfirmDialog } from '../../ConfirmDialog';
import { ErrorBoundary } from '../../ErrorBoundary';
import { Loading } from '../../States';
import type { MiniGameEntry } from './registry';
import { loadGame, saveGame } from './storage';
import type { GameScore } from './types';
// Schon hier geladen, damit der Tipp auf „Üben“ mitgezählt wird.
import './lastInput';
import { useBackGuard } from './useBackGuard';

interface Props {
  game: MiniGameEntry;
  seed: number;
  /** Null beim Üben: Nichts wird gespeichert, und „Beenden“ fragt nicht nach. */
  storageKey: string | null;
  /** Üben abbrechen. */
  onLeave: () => void;
  /** Die Partie steht fest. */
  onFinish: (log: string, score: number) => void;
}

/** Wie lange der Zugewinn an der Stelle des Wortes „Punkte“ steht. */
const GAIN_MS = 1200;

function useGain() {
  const [gain, setGain] = useState<{ points: number; at: number } | null>(null);
  useEffect(() => {
    if (!gain) return;
    const timer = setTimeout(() => setGain(null), GAIN_MS);
    return () => clearTimeout(timer);
  }, [gain]);
  return [gain, setGain] as const;
}

function useGameState(storageKey: string | null) {
  const [saved] = useState(() => (storageKey ? loadGame(storageKey) : null));
  const current = useRef<GameScore | null>(null);
  const [shown, setShown] = useState<GameScore | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [gain, setGain] = useGain();

  const onScore = useCallback(
    (state: GameScore) => {
      const before = current.current?.score;
      current.current = state;
      setShown(state);
      const added = state.gain ?? state.score - (before ?? state.score);
      if (added > 0) setGain({ points: added, at: state.score });
      if (storageKey) saveGame(storageKey, { log: state.log, score: state.score, done: false });
    },
    [storageKey, setGain],
  );
  const onDone = useCallback((_log: string, reason: string) => setEnd(reason), []);
  return { log: saved?.log ?? '', current, shown, gain, end, onScore, onDone };
}

interface BarProps {
  titleId: string;
  name: string;
  state: GameScore | null;
  gain: { points: number; at: number } | null;
  over: boolean;
  onEnd: () => void;
}

const unit = (points: number, one: string, many: string) => (points === 1 ? one : many);

function Bar({ titleId, name, state, gain, over, onEnd }: BarProps) {
  const points = state?.score ?? 0;
  return (
    <header className="wg-game__bar">
      <div className="wg-game__name">
        <h2 id={titleId}>{name}</h2>
        <p className="wg-meta">{state?.rest}</p>
      </div>
      <p className="wg-game__score">
        <b>{points}</b>{' '}
        {/* Der Zuwachs steht so lange an der Stelle des Wortes: Beide teilen sich einen Platz. */}
        <span className="wg-game__unit">
          <span className={gain ? 'is-covered' : undefined}>
            {unit(points, 'Punkt', 'Punkte')}
          </span>
          {gain && (
            <span className="wg-game__gain" key={gain.at} aria-hidden="true">
              +{gain.points}
            </span>
          )}
        </span>
      </p>
      <div className="wg-game__action">
        <Button small variant={over ? 'accent' : 'ghost'} onClick={onEnd}>
          {over ? 'Zum Ergebnis' : 'Beenden'}
        </Button>
      </div>
    </header>
  );
}

export function GameFrame({ game, seed, storageKey, onLeave, onFinish }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [asking, setAsking] = useState(false);
  const { log, current, shown, gain, end, onScore, onDone } = useGameState(storageKey);
  // Die Nachfrage nennt den Stand, der abgeschickt würde, auch wenn noch etwas fliegt.
  const points = (asking ? shown?.settle?.() : undefined) ?? shown?.score ?? 0;

  function finish() {
    const state: GameScore = current.current ?? { log, score: 0, rest: '' };
    const total = state.settle?.() ?? state.score;
    if (storageKey) saveGame(storageKey, { log: state.log, score: total, done: true });
    onFinish(state.log, total);
  }

  /** Beenden, Escape und Zurück führen alle hierher. */
  function requestEnd() {
    if (end !== null) finish();
    else if (storageKey === null) onLeave();
    else {
      current.current?.pause?.();
      setAsking((open) => !open);
    }
  }

  useBackGuard(requestEnd);

  // Wie in Dialog.tsx: Danach geht der Fokus dorthin zurück, wo er vorher war.
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    // Ist das Spiel schon geladen, stand sein Fokus vor dem Öffnen ins Leere.
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      dialog.close();
      const back = opener?.isConnected ? opener : document.getElementById('inhalt');
      if (back instanceof HTMLElement) back.focus();
    };
  }, []);

  // Nach „Abbrechen“ geht es im Spiel weiter, nicht auf „Beenden“ (der Dialog gibt den Fokus
  // vorher dorthin zurück).
  useEffect(() => {
    if (!asking) ref.current!.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, [asking]);

  // Nichts geht mehr: weiter mit „Zum Ergebnis“.
  useEffect(() => {
    if (end !== null) ref.current!.querySelector<HTMLElement>('.wg-game__bar button')?.focus();
  }, [end]);

  const { Component } = game;
  return (
    <dialog
      ref={ref}
      className="wg-game"
      aria-labelledby={titleId}
      // Ereignisse nicht an Dialoge darunter weiterreichen, sonst schließen sie mit.
      onCancel={(event) => {
        event.stopPropagation();
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        requestEnd();
      }}
      // Manche Browser schließen beim zweiten Escape ohne „cancel“: wieder öffnen.
      onClose={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget && !ref.current!.open) ref.current!.showModal();
      }}
    >
      <Bar
        titleId={titleId}
        name={game.name}
        state={shown}
        gain={gain}
        over={end !== null}
        onEnd={requestEnd}
      />
      <p className="wg-game__end" role="status">
        {end}
      </p>
      <div className="wg-game__stage">
        <ErrorBoundary>
          <Suspense fallback={<Loading />}>
            <Component seed={seed} log={log} onScore={onScore} onDone={onDone} />
          </Suspense>
        </ErrorBoundary>
      </div>
      {asking && end === null && (
        <ConfirmDialog
          title={`Mit ${points} ${unit(points, 'Punkt', 'Punkten')} beenden?`}
          text="Dein Ergebnis steht dann fest."
          confirmLabel="Beenden"
          onConfirm={async () => finish()}
          onClose={() => setAsking(false)}
        />
      )}
    </dialog>
  );
}
