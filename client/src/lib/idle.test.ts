import { describe, expect, it, vi } from 'vitest';
import { whenIdle } from './idle';

describe('whenIdle', () => {
  const run = (cancel = false) => {
    vi.useFakeTimers();
    const task = vi.fn();
    const stop = whenIdle(task, 100);
    if (cancel) stop();
    vi.advanceTimersByTime(100);
    vi.useRealTimers();
    return task;
  };

  it('führt die Aufgabe nach der Wartezeit aus, wenn nicht abgebrochen', () => {
    expect(run()).toHaveBeenCalledOnce();
    expect(run(true)).not.toHaveBeenCalled();
  });

  it('wartet auf eine ruhige Minute, wenn der Browser das kann', () => {
    const idle = vi.fn((task: () => void) => (task(), 1));
    vi.stubGlobal('requestIdleCallback', idle);
    vi.stubGlobal('cancelIdleCallback', vi.fn());
    expect(run()).toHaveBeenCalledOnce();
    expect(idle).toHaveBeenCalledOnce();
  });

  it('lädt bei „Datensparen“ nichts vorab', () => {
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    expect(run()).not.toHaveBeenCalled();
  });
});
