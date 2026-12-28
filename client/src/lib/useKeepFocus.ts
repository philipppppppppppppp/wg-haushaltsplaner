/*
 * Verschwindet das fokussierte Element (gelöschte Zeile, erledigter Knopf), fiele der Fokus auf
 * body. Er geht dann auf die nächste Überschrift davor, die es noch gibt.
 */
import { useEffect } from 'react';

interface Tracked {
  element: Element;
  /** Überschriften vor dem Element, die nächste zuletzt. */
  headings: HTMLElement[];
}

/** Dialoge holen den Fokus selbst zurück; außerhalb des Inhalts greift nichts ein. */
function track(target: EventTarget | null): Tracked | null {
  const main = document.getElementById('inhalt');
  if (!(target instanceof Element) || !main?.contains(target) || target.closest('dialog')) {
    return null;
  }
  const headings = [...main.querySelectorAll<HTMLElement>('h1, h2')].filter(
    (heading) => heading.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  return { element: target, headings };
}

function focusHeading({ headings }: Tracked): void {
  const heading = headings.findLast((candidate) => candidate.isConnected);
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus();
}

export function useKeepFocus(): void {
  useEffect(() => {
    let last = track(document.activeElement);
    const onFocus = (event: FocusEvent) => {
      last = track(event.target);
    };
    // Ein Klick daneben gibt den Fokus absichtlich auf.
    const onPointer = (event: PointerEvent) => {
      if (last && !last.element.contains(event.target as Node)) last = null;
    };
    const observer = new MutationObserver(() => {
      if (!last || last.element.isConnected) return;
      const gone = last;
      last = null;
      if (document.activeElement === document.body) focusHeading(gone);
    });
    document.addEventListener('focusin', onFocus);
    document.addEventListener('pointerdown', onPointer);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('pointerdown', onPointer);
      observer.disconnect();
    };
  }, []);
}
