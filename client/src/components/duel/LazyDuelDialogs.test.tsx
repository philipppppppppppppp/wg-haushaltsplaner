/* Die Dialoge bei langsamem und ausgefallenem Netz (#94): Fokus wie bisher, Fehler mit Ausweg. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LazyDuelDialogs } from './LazyDuelDialogs';
import { Dialog } from '../Dialog';

const code = vi.hoisted(() => ({
  arrive: () => {},
  fail: () => {},
  calls: 0,
}));

vi.mock('../../lib/preloadable', () => ({
  loadedComponent: () => undefined,
  preload: () =>
    new Promise((resolve, reject) => {
      code.calls += 1;
      code.fail = () => reject(new Error('weg'));
      code.arrive = () =>
        resolve({
          default: () => (
            <Dialog title="Fertig" onClose={() => {}}>
              <input aria-label="Erstes Feld" data-autofocus />
            </Dialog>
          ),
        });
    }),
}));

function open() {
  const onChange = vi.fn();
  const button = document.createElement('button');
  document.body.append(button);
  button.focus();
  const view = render(
    <LazyDuelDialogs open={{ kind: 'challenge' }} onChange={onChange} />,
  );
  return { onChange, button, ...view, actor: userEvent.setup() };
}

describe('LazyDuelDialogs', () => {
  it('zeigt sofort einen Dialog und setzt den Cursor ins erste Feld, sobald es da ist', async () => {
    const { button, unmount } = open();
    expect(screen.getByRole('dialog', { name: 'Herausfordern' })).toBeInTheDocument();
    code.arrive();
    expect(await screen.findByLabelText('Erstes Feld')).toHaveFocus();
    unmount();
    expect(button).toHaveFocus();
    button.remove();
  });

  it('lässt sich schon beim Laden schließen', async () => {
    const { actor, onChange } = open();
    await actor.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('erklärt einen Ladefehler, versucht es erneut und lädt beim zweiten Mal neu', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    const { actor } = open();
    const before = code.calls;
    code.fail();
    expect(await screen.findByRole('alert')).toHaveTextContent('Keine Verbindung zum Server');
    await actor.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(code.calls).toBe(before + 1);
    code.fail();
    await actor.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    expect(reload).toHaveBeenCalled();
  });
});
