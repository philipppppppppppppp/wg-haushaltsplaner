/* Spielauswahl als Radiogruppe mit kleinen Fotos. */
import { GAMES } from "./games/registry";

export function GamePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset className="wg-picker">
      <legend>Welches Spiel?</legend>
      {GAMES.map((game) => (
        <label key={game.id} className="wg-motif">
          <input
            type="radio"
            name="game"
            value={game.id}
            checked={value === game.id}
            onChange={() => onChange(game.id)}
          />
          <img
            className="wg-photo"
            src={game.photo}
            alt=""
            width="720"
            height="540"
            decoding="async"
          />
          <span>{game.name}</span>
        </label>
      ))}
    </fieldset>
  );
}
