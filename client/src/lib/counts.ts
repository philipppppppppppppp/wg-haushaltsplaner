/* Offene Anfragen an mich, für die Zähler in der Navigation. Wer sie lädt, meldet sie hier. */
import { useSyncExternalStore } from 'react';
import type { Overview } from '../api/types';

export type RequestCounts = Overview['counts'];

const NONE: RequestCounts = { incomingSwaps: 0, incomingDuels: 0 };
let counts = NONE;
const listeners = new Set<() => void>();

export function setRequestCounts(next: RequestCounts = NONE): void {
  counts = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRequestCounts(): RequestCounts {
  return useSyncExternalStore(subscribe, () => counts);
}
