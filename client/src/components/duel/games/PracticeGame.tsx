/* Üben: zufällige Startlage, ohne Einsatz, nichts wird gespeichert. */
import { useState } from 'react';
import { Button } from '../../Button';
import { Dialog } from '../../Dialog';
import { Score } from '../Score';
import { GameFrame } from './GameFrame';
import type { MiniGameEntry } from './registry';

const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

export function PracticeGame({ game, onClose }: { game: MiniGameEntry; onClose: () => void }) {
  const [round, setRound] = useState(() => ({ number: 1, seed: randomSeed() }));
  const [score, setScore] = useState<number | null>(null);

  if (score === null) {
    return (
      <GameFrame
        key={round.number}
        game={game}
        seed={round.seed}
        storageKey={null}
        onLeave={onClose}
        onFinish={(_log, points) => setScore(points)}
      />
    );
  }
  return (
    <Dialog title={`${game.name}, geübt`} onClose={onClose}>
      <div className="wg-stack">
        <Score points={score} />
        <p className="wg-muted">Zum Üben, ohne Einsatz. Nichts wird gespeichert.</p>
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose}>
            Fertig
          </Button>
          <Button
            variant="accent"
            data-autofocus
            onClick={() => {
              setRound({ number: round.number + 1, seed: randomSeed() });
              setScore(null);
            }}
          >
            Noch einmal
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
