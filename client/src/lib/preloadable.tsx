/*
 * Wie React.lazy, aber was schon geladen ist, steht ohne Ladeanzeige sofort da. React.lazy zeigt
 * beim ersten Mal immer kurz die Ersatzanzeige, und die bleibt dann mindestens 300 ms stehen.
 */
import { lazy, useState, type ComponentType } from 'react';

export type Load<P> = () => Promise<{ default: ComponentType<P> }>;

const loaded = new WeakMap<object, unknown>();

export async function preload<P>(load: Load<P>): Promise<{ default: ComponentType<P> }> {
  const module = await load();
  loaded.set(load, module.default);
  return module;
}

export const loadedComponent = <P,>(load: Load<P>) =>
  loaded.get(load) as ComponentType<P> | undefined;

export function preloadable<P extends object>(load: Load<P>): ComponentType<P> {
  const Lazy = lazy(() => preload(load));
  return function Preloadable(props: P) {
    // Einmal entschieden: Ein Wechsel würde die Seite neu einhängen.
    const [Component] = useState<ComponentType<P>>(() => loadedComponent(load) ?? Lazy);
    return <Component {...props} />;
  };
}
