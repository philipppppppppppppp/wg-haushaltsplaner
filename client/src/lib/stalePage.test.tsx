import { act, render, renderHook, screen } from '@testing-library/react';
import { StrictMode, useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markStale, SLOW_MS, useStalePage } from './stalePage';

/** Wie useLoad mit altem Stand: angemeldet, solange es eingehängt ist. */
function Waiting() {
  useLayoutEffect(() => markStale(), []);
  return null;
}

function Page({ waiting, path = '/', held = true }: { waiting: number; path?: string; held?: boolean }) {
  const { ref, busy, slow } = useStalePage(path);
  return (
    <div ref={ref} data-testid="seite" data-busy={busy} data-slow={slow}>
      {held && <button type="button">Knopf</button>}
      {Array.from({ length: waiting }, (_, index) => (
        <Waiting key={index} />
      ))}
    </div>
  );
}

const state = () => {
  const { busy, slow } = screen.getByTestId('seite').dataset;
  return { busy: busy === 'true', slow: slow === 'true' };
};
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useStalePage', () => {
  it('bleibt gesperrt, bis auch der letzte Wartende fertig ist, auch im StrictMode', () => {
    const { rerender } = render(<Page waiting={2} />, { wrapper: StrictMode });
    expect(state().busy).toBe(true);
    rerender(<Page waiting={1} />);
    expect(state().busy).toBe(true);
    rerender(<Page waiting={0} />);
    expect(state()).toEqual({ busy: false, slow: false });
  });

  it('lässt nach dem Aushängen mitten im Laden nichts gesperrt', () => {
    render(<Page waiting={2} />, { wrapper: StrictMode }).unmount();
    expect(renderHook(() => useStalePage('/')).result.current.busy).toBe(false);
  });

  it('meldet langes Warten erst nach einer Weile und beginnt je Seite neu', async () => {
    const { rerender } = render(<Page waiting={1} />);
    await wait(SLOW_MS - 1);
    expect(state().slow).toBe(false);
    await wait(1);
    expect(state().slow).toBe(true);
    rerender(<Page waiting={1} path="/kosten" />);
    expect(state().slow).toBe(false);
    await wait(SLOW_MS);
    expect(state().slow).toBe(true);
  });

  // jsdom kennt inert nicht: Das Wegnehmen des Fokus durch den Browser wird nachgestellt.
  it('gibt den Fokus zurück, wenn er inzwischen nirgends ist', () => {
    const { rerender } = render(<Page waiting={0} />);
    const button = screen.getByRole('button');
    button.focus();
    rerender(<Page waiting={1} />);
    button.blur();
    rerender(<Page waiting={0} />);
    expect(button).toHaveFocus();
  });

  it('nimmt den Fokus nicht weg, wenn man schon woanders ist', () => {
    const elsewhere = document.body.appendChild(document.createElement('button'));
    const { rerender } = render(<Page waiting={0} />);
    screen.getByText('Knopf').focus();
    rerender(<Page waiting={1} />);
    elsewhere.focus();
    rerender(<Page waiting={0} />);
    expect(elsewhere).toHaveFocus();
    elsewhere.remove();
  });
});
