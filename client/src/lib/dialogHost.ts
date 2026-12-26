/*
 * Ein modales <dialog> sperrt alles außerhalb. Damit die Meldung mit „Rückgängig“ bedienbar
 * bleibt, zeigt der ToastProvider sie im obersten offenen Dialog.
 */
import { useSyncExternalStore } from 'react';

let hosts: readonly HTMLElement[] = [];
const listeners = new Set<() => void>();

function change(next: readonly HTMLElement[]): void {
  hosts = next;
  listeners.forEach((listener) => listener());
}

export function addDialogHost(host: HTMLElement): () => void {
  change([...hosts, host]);
  return () => change(hosts.filter((other) => other !== host));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDialogHost(): HTMLElement | null {
  return useSyncExternalStore(subscribe, () => hosts.at(-1) ?? null);
}
