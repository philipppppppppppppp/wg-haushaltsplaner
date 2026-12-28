/*
 * Zurück (Rücktaste am Handy) darf das Spiel nicht verlassen: Ein eigener Eintrag im Verlauf
 * fängt den Schritt ab. Die Adresse bleibt gleich, der Router bleibt auf der Seite.
 */
import { useEffect, useRef } from 'react';

const guarded = () => (window.history.state as { wgGame?: boolean } | null)?.wgGame === true;

const push = () =>
  window.history.pushState({ ...(window.history.state as object | null), wgGame: true }, '');

export function useBackGuard(onBack: () => void): void {
  const handler = useRef(onBack);
  useEffect(() => {
    handler.current = onBack;
  });
  useEffect(() => {
    if (!guarded()) push();
    const onPop = () => {
      push();
      handler.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      // Erst danach: Im Entwicklungsmodus hängt React den Rahmen gleich wieder ein.
      setTimeout(() => {
        if (!document.querySelector('.wg-game') && guarded()) window.history.back();
      });
    };
  }, []);
}
