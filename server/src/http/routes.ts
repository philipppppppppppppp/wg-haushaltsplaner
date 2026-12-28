/**
 * Gemeinsames Handwerkszeug aller Router: Eingaben mit zod prüfen (Q-ZU-1), Pfad-IDs lesen.
 * Regeln: docs/api/konventionen.md. Hier steht keine Fachlogik.
 */
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Config } from '../config.js';
import type { Db } from '../db/database.js';
import { notFound } from '../domain/errors.js';
import { AppError, type FieldErrors } from '../lib/errors.js';
import { cleanText } from '../lib/text.js';
import type { Guards } from '../middleware/guards.js';

/** Was ein Router braucht; `AppDeps` aus app.ts passt darauf. */
export interface RouteDeps {
  db: Db;
  config: Config;
  now: () => Date;
}

const CHECK_VALUE = 'Bitte prüfe diesen Wert.';

function fieldsOf(error: z.ZodError): FieldErrors {
  const entries = error.issues.flatMap((issue) => {
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map((key) => [key, 'Dieses Feld kennen wir nicht.']);
    }
    return [[issue.path.join('.') || 'body', issue.message]];
  });
  return Object.fromEntries(entries) as FieldErrors;
}

/** Gibt die geprüften Werte zurück oder wirft 400 mit einer Meldung je Feld. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input, { error: () => CHECK_VALUE });
  if (result.success) return result.data;
  const fields = fieldsOf(result.error);
  throw new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', fields);
}

/** Aktionen ohne Body: nichts oder ein leeres Objekt. */
export function parseEmpty(body: unknown): void {
  parse(z.strictObject({}).optional(), body);
}

/** Pfad-ID. Alles außer einer positiven Ganzzahl gibt es nicht (404). */
export function pathId(value: unknown): number {
  const id = typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(id)) throw notFound();
  return id;
}

/** ID im Body oder in der Auswahl. */
export function bodyId(message: string) {
  return z.int({ error: message }).positive({ error: message });
}

/** Leerraum und Steuerzeichen, die vor dem Trimmen zusätzlich erlaubt sind. */
const PADDING = 200;

/**
 * Länge in Zeichen (Codepunkte), so zählen auch der Vertrag und SQLite. Ein Codepunkt hat
 * höchstens zwei UTF-16-Einheiten: Was länger ist, wird gar nicht erst zerlegt.
 */
function between(min: number, max: number) {
  return (value: string) => {
    if (value.length > 2 * max) return false;
    const length = [...value].length;
    return length >= min && length <= max;
  };
}

/**
 * Text: säubern (lib/text.ts), dann die Länge prüfen. `min` ist 0, wo der Vertrag
 * einen leeren Text erlaubt.
 */
export function text(max: number, message: string, min = 1) {
  return z
    .string({ error: message })
    .max(2 * max + PADDING, { error: message, abort: true }) // vor jeder weiteren Verarbeitung
    .transform(cleanText)
    .refine(between(min, max), { error: message });
}

/** Passwörter und Token: nie trimmen. */
export function secret(min: number, max: number, message: string) {
  return z.string({ error: message }).refine(between(min, max), { error: message });
}

/** Außerhalb davon ist es ein Tippfehler, und Tagesrechnungen verlassen die vier Stellen. */
const FIRST_DAY = '2000-01-01';
const LAST_DAY = '2099-12-31';

/** Kalendertag JJJJ-MM-TT, den es wirklich gibt, in den Jahren 2000 bis 2099. */
export function calendarDay(message = 'Bitte wähle ein gültiges Datum.') {
  return z.iso
    .date({ error: message, abort: true }) // sonst überschreibt die Meldung zum Bereich diese
    .refine((day) => day >= FIRST_DAY && day <= LAST_DAY, {
      error: 'Bitte wähle ein Datum zwischen 2000 und 2099.',
    });
}

/** `requireAuth` und `requireWg` als eine Middleware, damit die Handler ihre Typen behalten. */
export function memberOnly({ requireAuth, requireWg }: Guards): RequestHandler {
  return Router().use(requireAuth, requireWg);
}
