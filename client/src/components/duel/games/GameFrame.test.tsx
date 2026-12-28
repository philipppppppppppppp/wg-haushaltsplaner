import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createState, place, score } from 'spiele/setzkasten';
import { describe, expect, it, vi } from 'vitest';
import { GameFrame } from './GameFrame';
import { findGame, type MiniGameEntry } from './registry';
import { loadGame, saveGame } from './storage';

const game = findGame('setzkasten') as MiniGameEntry;
const SEED = 1;
/** Erstes Teil oben links. */
const FIRST_MOVE = '000';

async function open(storageKey: string | null = 'run-1') {
  const onFinish = vi.fn();
  const onLeave = vi.fn();
  const view = render(
    <GameFrame
      game={game}
      seed={SEED}
      storageKey={storageKey}
      onLeave={onLeave}
      onFinish={onFinish}
    />,
  );
  await screen.findByRole('group', { name: 'Deine Teile' });
  await screen.findByText(/^Noch \d+ Teile$/);
  return { ...view, onFinish, onLeave, actor: userEvent.setup() };
}

const frame = () => screen.getByRole('dialog', { name: 'Setzkasten' });
const end = () => screen.getByRole('button', { name: 'Beenden' });

describe('GameFrame', () => {
  it('spielt ein gespeichertes Protokoll nach und macht dort weiter', async () => {
    saveGame('run-1', { log: FIRST_MOVE, score: 0, done: false });
    await open();
    const points = score(SEED, FIRST_MOVE)!;
    expect(points).toBe(place(createState(SEED), { piece: 0, column: 0, row: 0 })!.points);
    expect(frame()).toHaveTextContent(`${points} Punkte`);
    expect(frame()).toHaveTextContent('Noch 29 Teile');
    expect(loadGame('run-1')).toEqual({ log: FIRST_MOVE, score: points, done: false });
  });

  it('beginnt bei einem unbrauchbaren Protokoll von vorn', async () => {
    saveGame('run-1', { log: 'kaputt', score: 99, done: false });
    await open();
    expect(frame()).toHaveTextContent('Noch 30 Teile');
    expect(frame()).toHaveTextContent('0 Punkte');
  });

  it('fragt im Duell vor dem Beenden nach, „Abbrechen“ spielt weiter', async () => {
    saveGame('run-1', { log: FIRST_MOVE, score: 0, done: false });
    const { actor, onFinish } = await open();
    const points = score(SEED, FIRST_MOVE)!;
    await actor.click(end());
    const question = screen.getByRole('dialog', { name: `Mit ${points} Punkten beenden?` });
    await actor.click(within(question).getByRole('button', { name: 'Abbrechen' }));
    expect(onFinish).not.toHaveBeenCalled();

    await actor.click(end());
    const again = screen.getByRole('dialog', { name: `Mit ${points} Punkten beenden?` });
    await actor.click(within(again).getByRole('button', { name: 'Beenden' }));
    expect(onFinish).toHaveBeenCalledWith(FIRST_MOVE, points);
    expect(loadGame('run-1')).toEqual({ log: FIRST_MOVE, score: points, done: true });
  });

  it('beim Üben geht „Beenden“ sofort und nichts wird gespeichert', async () => {
    const { actor, onLeave } = await open(null);
    await actor.click(end());
    expect(onLeave).toHaveBeenCalled();
    expect(localStorage).toHaveLength(0);
  });

  it('Zurück verlässt das Spiel nicht, sondern fragt nach', async () => {
    const { onFinish } = await open();
    expect(window.history.state).toMatchObject({ wgGame: true });
    act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
    expect(screen.getByRole('dialog', { name: 'Mit 0 Punkten beenden?' })).toBeInTheDocument();
    expect(onFinish).not.toHaveBeenCalled();
    expect(window.history.state).toMatchObject({ wgGame: true });
  });

  it('ist das Spiel schon geladen, liegt der Fokus auf dem ersten Teil', async () => {
    (await open(null)).unmount();
    await open(null);
    const pieces = screen.getByRole('group', { name: 'Deine Teile' });
    expect(within(pieces).getAllByRole('button')[0]).toHaveFocus();
  });

  it('Escape fragt nach, statt zu schließen', async () => {
    await open();
    fireEvent(frame(), new Event('cancel', { cancelable: true }));
    expect(screen.getByRole('dialog', { name: 'Mit 0 Punkten beenden?' })).toBeInTheDocument();
  });
});
