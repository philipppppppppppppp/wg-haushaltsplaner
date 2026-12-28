import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { PracticeGame } from './PracticeGame';
import { findGame, type MiniGameEntry } from './registry';
import type { GameProps } from './types';

/** Ein Zug, dann ist Schluss. */
function OneMove({ onDone }: GameProps) {
  return (
    <button type="button" data-autofocus onClick={() => onDone('', 'Nichts passt mehr.')}>
      Teil
    </button>
  );
}

const game = {
  ...(findGame('setzkasten') as MiniGameEntry),
  Component: OneMove,
} as unknown as MiniGameEntry;

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Üben
      </button>
      {open && <PracticeGame game={game} onClose={() => setOpen(false)} />}
    </>
  );
}

const button = (name: string) => screen.getByRole('button', { name });

async function playToScore(actor: ReturnType<typeof userEvent.setup>) {
  await actor.click(button('Teil'));
  expect(button('Zum Ergebnis')).toHaveFocus();
  await actor.keyboard('{Enter}');
  return screen.getByRole('dialog', { name: 'Setzkasten, geübt' });
}

describe('Fokus beim Üben', () => {
  it('Spielende, „Noch einmal“ und „Fertig“ lassen den Fokus nie fallen', async () => {
    const actor = userEvent.setup();
    render(<Page />);
    await actor.click(button('Üben'));
    const score = await playToScore(actor);

    await actor.click(within(score).getByRole('button', { name: 'Noch einmal' }));
    expect(button('Teil')).toHaveFocus();

    const again = await playToScore(actor);
    await actor.click(within(again).getByRole('button', { name: 'Fertig' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(button('Üben')).toHaveFocus();
  });

  it('„Beenden“ führt zurück auf den Auslöser', async () => {
    const actor = userEvent.setup();
    render(<Page />);
    await actor.click(button('Üben'));
    await actor.click(button('Beenden'));
    expect(button('Üben')).toHaveFocus();
  });
});
