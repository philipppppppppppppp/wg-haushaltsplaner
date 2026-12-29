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

  it('zeigt mit remember beim nächsten Mal sofort den letzten Stand und lädt neu', async () => {
    let answer = 'alt';
    const loader = () => Promise.resolve(answer);
    const first = renderHook(() => useLoad(loader, true));
    await waitFor(() => expect(first.result.current.data).toBe('alt'));
    first.unmount();
    answer = 'neu';
    const again = renderHook(() => useLoad(loader, true));
    expect(again.result.current).toMatchObject({ data: 'alt', stale: true, loading: false });
    await waitFor(() => expect(again.result.current).toMatchObject({ data: 'neu', stale: false }));
  });

  it('verwirft den gemerkten Stand, wenn das Nachladen scheitert', async () => {
    const failure = new Error('weg');
    let fails = false;
    const loader = () => (fails ? Promise.reject(failure) : Promise.resolve('alt'));
    const first = renderHook(() => useLoad(loader, true));
    await waitFor(() => expect(first.result.current.data).toBe('alt'));
    first.unmount();
    fails = true;
    const again = renderHook(() => useLoad(loader, true));
    await waitFor(() => expect(again.result.current.error).toBe(failure));
    expect(again.result.current).toMatchObject({ data: null, stale: false, loading: false });
  });

  it('merkt sich ohne remember nichts, Dialoge beginnen nie mit altem Stand', async () => {
    const loader = () => Promise.resolve('alt');
    const first = renderHook(() => useLoad(loader));
    await waitFor(() => expect(first.result.current.data).toBe('alt'));
    first.unmount();
    expect(renderHook(() => useLoad(loader)).result.current.data).toBeNull();
  });

  it('schweigt nicht, solange nur der alte Stand dasteht', async () => {
    const failure = new Error('weg');
    let answer = () => Promise.resolve('alt');
    const loader = () => answer();
    const first = renderHook(() => useLoad(loader, true));
    await waitFor(() => expect(first.result.current.data).toBe('alt'));
    first.unmount();
    answer = () => new Promise<string>(() => {});
    const again = renderHook(() => useLoad(loader, true));
    answer = () => Promise.reject(failure);
    await act(async () => again.result.current.refresh());
    expect(again.result.current.error).toBe(failure);
  });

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
