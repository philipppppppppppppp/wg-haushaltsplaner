/* Vorabladen, sobald der Browser Zeit hat. */
export const savesData = (): boolean =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Führt `task` nach `delay` in einer ruhigen Minute aus, bei „Datensparen“ gar nicht. Liefert das
 * Abbrechen zurück.
 */
export function whenIdle(task: () => void, delay: number): () => void {
  if (savesData()) return () => {};
  let idle: number | undefined;
  const timer = setTimeout(() => {
    if (window.requestIdleCallback) idle = window.requestIdleCallback(task);
    else task();
  }, delay);
  return () => {
    clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback(idle);
  };
}
