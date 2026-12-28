import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useLoad } from './useLoad';

describe('useLoad', () => {
  const first = () => Promise.resolve('alt');

  const setup = async (loader: () => Promise<string> = first) => {
    const view = renderHook(({ load }) => useLoad(load), { initialProps: { load: loader } });
    await waitFor(() => expect(view.result.current.data).toBe('alt'));
    return view;
  };

  it('schweigt, wenn das stille Nachladen scheitert', async () => {
    let calls = 0;
    const flaky = () => (calls++ ? Promise.reject(new Error('weg')) : Promise.resolve('alt'));
    const { result } = await setup(flaky);
    await act(async () => result.current.refresh());
    expect(calls).toBe(2);
    expect(result.current).toMatchObject({ data: 'alt', error: null });
  });

  it('meldet nach refresh den Fehler eines neuen Loaders', async () => {
    const { result, rerender } = await setup();
    await act(async () => result.current.refresh());
    const failure = new Error('weg');
    await act(async () => rerender({ load: () => Promise.reject(failure) }));
    expect(result.current).toMatchObject({ data: 'alt', error: failure });
  });
});
