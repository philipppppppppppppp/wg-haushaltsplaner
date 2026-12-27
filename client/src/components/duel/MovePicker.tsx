/* Je Runde eine Radiogruppe, dazu „Zufällig wählen“ (AK-F3-1a). */
import { useId, useState } from "react";
import type { Move } from "../../api/types";
import type { FieldErrors } from "../../lib/useSubmit";
import { Button } from "../Button";
import { Icon } from "../Icons";
import { MOVE_LABELS, MOVES, randomMove } from "./moves";

export const ROUND_FIELDS = ["round1", "round2", "round3"] as const;

/** Prüfung vor dem Senden: jede Runde braucht einen Zug. */
export function missingMoves(values: Record<string, string>): FieldErrors {
  return Object.fromEntries(
    ROUND_FIELDS.flatMap((name, index) =>
      values[name] ? [] : [[name, `Wähle einen Zug für Runde ${index + 1}.`]],
    ),
  );
}

export const movesFrom = (values: Record<string, string>): Move[] =>
  ROUND_FIELDS.map((name) => values[name] as Move);

interface RoundProps {
  name: string;
  label: string;
  value: Move | undefined;
  error?: string;
  onChange: (move: Move) => void;
}

function Round({ name, label, value, error, onChange }: RoundProps) {
  const errorId = useId();
  return (
    <fieldset
      className="wg-round"
      aria-describedby={error ? errorId : undefined}
    >
      <legend>{label}</legend>
      <div className="wg-moves">
        {MOVES.map((move) => (
          <label key={move} className="wg-move">
            <input
              type="radio"
              name={name}
              value={move}
              checked={value === move}
              aria-invalid={error && !value ? true : undefined}
              onChange={() => onChange(move)}
            />
            <span>
              <Icon name={move} />
              {MOVE_LABELS[move]}
            </span>
          </label>
        ))}
      </div>
      {error && !value && (
        <p className="wg-field-error" id={errorId}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function MovePicker({ errors }: { errors: FieldErrors }) {
  const [moves, setMoves] = useState<(Move | undefined)[]>([]);
  const set = (index: number, move: Move) =>
    setMoves((old) =>
      ROUND_FIELDS.map((_, i) => (i === index ? move : old[i])),
    );
  return (
    <>
      {ROUND_FIELDS.map((name, index) => (
        <Round
          key={name}
          name={name}
          label={`Runde ${index + 1}`}
          value={moves[index]}
          error={errors[name]}
          onChange={(move) => set(index, move)}
        />
      ))}
      <Button
        variant="secondary"
        small
        onClick={() => setMoves(ROUND_FIELDS.map(randomMove))}
      >
        Zufällig wählen
      </Button>
    </>
  );
}
