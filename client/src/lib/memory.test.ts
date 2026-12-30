import { describe, expect, it, vi } from 'vitest';
import { dataChanged } from './changes';
import { forget, keeper, keepEarly, MAX_AGE_MS, recall, takeEarly } from './memory';

const loader = () => Promise.resolve('neu');

describe('Gemerkter Stand je Loader', () => {
  it('gibt zurück, was gemerkt wurde, und nichts für andere Loader', () => {
    keeper(loader).keep('alt');
    expect(recall(loader)).toBe('alt');
    expect(recall(() => Promise.resolve('x'))).toBeNull();
  });

  it('vergisst nach jeder eigenen Änderung', () => {
    keeper(loader).keep('alt');
    dataChanged();
    expect(recall(loader)).toBeNull();
  });

  it('merkt nichts, was vor dem Vergessen angefragt wurde', () => {
    const { keep } = keeper(loader);
    forget();
    keep('von vorher');
    expect(recall(loader)).toBeNull();
  });

  it('vergisst nach einigen Minuten und nach einem Fehler', () => {
    vi.useFakeTimers();
    keeper(loader).keep('alt');
    vi.advanceTimersByTime(MAX_AGE_MS + 1);
    expect(recall(loader)).toBeNull();
    vi.useRealTimers();
    keeper(loader).keep('alt');
    keeper(loader).drop();
    expect(recall(loader)).toBeNull();
  });

  it('gibt Vorabangefragtes genau einmal und nicht ewig', () => {
    vi.useFakeTimers();
    const answer = Promise.resolve(1);
    keepEarly('/a', answer);
    expect(takeEarly('/a')).toBe(answer);
    expect(takeEarly('/a')).toBeUndefined();
    keepEarly('/a', answer);
    vi.advanceTimersByTime(20_000);
    expect(takeEarly('/a')).toBeUndefined();
    vi.useRealTimers();
  });
});
