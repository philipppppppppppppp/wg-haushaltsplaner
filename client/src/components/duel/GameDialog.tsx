/* Ein Spiel ansehen: Foto, Regeln, dann herausfordern oder üben. */
import { useEffect } from 'react';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import type { GameEntry, MiniGameEntry } from './games/registry';

interface Props {
  game: GameEntry;
  onChallenge: () => void;
  onPractice: (game: MiniGameEntry) => void;
  onClose: () => void;
}

export function GameDialog({ game, onChallenge, onPractice, onClose }: Props) {
  useEffect(() => game.preload?.(), [game]);
  return (
    <Dialog title={game.name} onClose={onClose}>
      <div className="wg-stack wg-game-info">
        <img className="wg-photo" src={game.photo} alt={game.photoAlt} width="720" height="540" />
        <ul className="wg-rule-list" aria-label="Regeln">
          {game.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <div className="wg-dialog__actions">
          {game.Component && (
            <Button variant="ghost" onClick={() => onPractice(game)}>
              Üben
            </Button>
          )}
          <Button variant="accent" onClick={onChallenge} data-autofocus>
            Herausfordern
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
