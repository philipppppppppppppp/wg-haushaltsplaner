/* Ergebnis Runde für Runde, überspringbar (AK-F3-2a, 3a, 3b). */
import { useId, useRef, useState, type CSSProperties } from "react";
import type {
  DuelResult,
  FinishedDuel,
  Move,
  PersonRef,
} from "../../api/types";
import { useMember } from "../../lib/session";
import { Avatar } from "../Avatar";
import { buttonClass } from "../Button";
import { Dialog } from "../Dialog";
import { Icon } from "../Icons";
import { MOVE_LABELS } from "./moves";
import { nameFor, outcome } from "./outcome";

/** Ohne Bewegung steht alles sofort da (base.css schaltet die Animation ab). */
const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

const SIGNS = { challenger: ">", opponent: "<", draw: "=" } as const;

function Player({ person, userId }: { person: PersonRef; userId: number }) {
  return (
    <span className="wg-result__player">
      <Avatar person={person} />
      {nameFor(person, userId)}
    </span>
  );
}

function MoveBox({
  player,
  move,
  wins,
}: {
  player: string;
  move: Move;
  wins: boolean;
}) {
  return (
    <span className={wins ? "wg-result__move is-winner" : "wg-result__move"}>
      <span className="wg-sr-only">{player}: </span>
      <Icon name={move} />
      {MOVE_LABELS[move]}
      {wins && <span className="wg-sr-only">, gewinnt</span>}
    </span>
  );
}

interface RoundProps {
  round: DuelResult["rounds"][number];
  index: number;
  names: [string, string];
  still?: CSSProperties;
}

function Round({ round, index, names, still }: RoundProps) {
  const { winner } = round;
  return (
    <li
      className="wg-result__row"
      style={{ "--wg-step": index, ...still } as CSSProperties}
    >
      <span className="wg-meta">Runde {index + 1}</span>
      <MoveBox
        player={names[0]}
        move={round.challengerMove}
        wins={winner === "challenger"}
      />
      <span className="wg-result__sign" aria-hidden="true">
        {SIGNS[winner ?? "draw"]}
      </span>
      <MoveBox
        player={names[1]}
        move={round.opponentMove}
        wins={winner === "opponent"}
      />
      {winner === null && <span className="wg-sr-only">, unentschieden</span>}
    </li>
  );
}

export function ResultDialog({
  duel,
  onClose,
}: {
  duel: FinishedDuel;
  onClose: () => void;
}) {
  const { user } = useMember();
  const [done, setDone] = useState(reducedMotion);
  const skip = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const summaryId = useId();
  const { title, text } = outcome(duel, user.id);
  const names: [string, string] = [
    nameFor(duel.challenger, user.id),
    nameFor(duel.opponent, user.id),
  ];
  const still = done ? { animation: "none" } : undefined;

  function finish() {
    // Der Knopf zum Überspringen verschwindet: Der Fokus darf nicht mit ihm gehen.
    if (document.activeElement === skip.current) close.current?.focus();
    setDone(true);
  }

  return (
    <Dialog title="Duell-Ergebnis" onClose={onClose}>
      <ol className="wg-result">
        <li className="wg-result__row wg-result__row--head">
          <span />
          <Player person={duel.challenger} userId={user.id} />
          <span className="wg-result__sign">vs</span>
          <Player person={duel.opponent} userId={user.id} />
        </li>
        {duel.result.rounds.map((round, index) => (
          // Es sind immer genau drei Runden in fester Reihenfolge.
          <Round
            key={index}
            round={round}
            index={index}
            names={names}
            still={still}
          />
        ))}
        <li
          className="wg-result__final"
          style={still}
          onAnimationEnd={finish}
          id={summaryId}
        >
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      </ol>
      <div className="wg-dialog__actions">
        {!done && (
          <button
            type="button"
            className={buttonClass({ variant: "ghost" })}
            ref={skip}
            onClick={finish}
          >
            Animation überspringen
          </button>
        )}
        <button
          type="button"
          className={buttonClass()}
          ref={close}
          onClick={onClose}
          aria-describedby={summaryId}
          data-autofocus
        >
          Fertig
        </button>
      </div>
    </Dialog>
  );
}
