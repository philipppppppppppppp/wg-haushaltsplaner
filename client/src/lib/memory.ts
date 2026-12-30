/*
 * Antworten, die schon da sind, bevor eine Seite sie braucht, nur im Arbeitsspeicher:
 * - der letzte Stand je Loader, damit er beim Zurückkehren sofort dasteht,
 * - beim Start vorab Angefragtes, das es genau einmal gibt.
 * Nach jeder eigenen Änderung und bei jedem Wechsel der Anmeldung (Abmelden, Ablauf, andere Person
 * oder WG) ist alles vergessen.
 */
type Loader = () => Promise<unknown>;

/** Älteres zeigt zu leicht falsche Fälligkeiten („heute“). */
export const MAX_AGE_MS = 5 * 60_000;

/** So lange wartet auch jede andere Anfrage höchstens. */
const EARLY_MAX_AGE_MS = 15_000;

let entries = new WeakMap<Loader, { data: unknown; at: number }>();
let generation = 0;
const early = new Map<string, { answer: Promise<unknown>; at: number }>();

export function forget(): void {
  entries = new WeakMap();
  generation += 1;
  early.clear();
}

export function keepEarly(url: string, answer: Promise<unknown>): void {
  early.set(url, { answer, at: Date.now() });
}

export function takeEarly(url: string): Promise<unknown> | undefined {
  const entry = early.get(url);
  early.delete(url);
  return entry && Date.now() - entry.at < EARLY_MAX_AGE_MS ? entry.answer : undefined;
}

export function recall<T>(loader: () => Promise<T>): T | null {
  const entry = entries.get(loader);
  if (!entry || Date.now() - entry.at > MAX_AGE_MS) return null;
  return entry.data as T;
}

/** Vor dem Laden aufrufen: Was vor einem `forget` angefragt wurde, wird nicht mehr gemerkt. */
export function keeper(loader: Loader): { keep: (data: unknown) => void; drop: () => void } {
  const since = generation;
  return {
    keep: (data) => {
      if (since === generation) entries.set(loader, { data, at: Date.now() });
    },
    drop: () => void entries.delete(loader),
  };
}
