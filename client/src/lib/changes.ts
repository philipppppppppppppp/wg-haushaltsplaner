/* Nach jeder Aktion laden alle sichtbaren Ansichten neu (Seite, Zähler in der Navigation). */
import { useEffect } from 'react';
import { forget } from './memory';

const listeners = new Set<() => void>();

export function dataChanged(): void {
  forget();
  listeners.forEach((listener) => listener());
}

export function onDataChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useOnDataChange(reload: () => void): void {
  useEffect(() => onDataChange(reload), [reload]);
}
