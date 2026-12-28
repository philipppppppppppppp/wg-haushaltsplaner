/* Geld ist immer eine ganze Zahl in Cent; nichts wird still gerundet (Q-SA-3). */

export const MAX_CENTS = 10_000_000;
const MAX_INPUT = 20;

const EXAMPLE = 'zum Beispiel 12,50.';
const INVALID = `Gib einen Betrag größer 0 ein, ${EXAMPLE}`;
const DECIMALS = `Höchstens 2 Stellen nach dem Komma, ${EXAMPLE}`;
const TOO_LARGE = `Höchstens 100.000,00 € gehen, ${EXAMPLE}`;
const AMBIGUOUS = 'Das ist nicht eindeutig. Schreibe 1.234,00 oder 1234.';

/** „1.234,56“: Tausenderpunkte, dann Komma. */
const GROUPED = /^([1-9]\d{0,2}(?:\.\d{3})+),(\d{1,2})$/;
/** „12“, „12,5“, „12.50“. */
const PLAIN = /^(\d+)(?:[.,](\d{1,2}))?$/;
const TOO_PRECISE = /^\d+,\d{3,}$|^\d+\.(\d{4,}|\d{3},\d*)$|^0\.\d{3}$/;

export type Amount = { ok: true; cents: number } | { ok: false; message: string };

const invalid = (message: string): Amount => ({ ok: false, message });

function rejection(text: string): string {
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(text)) return AMBIGUOUS;
  return TOO_PRECISE.test(text) ? DECIMALS : INVALID;
}

/** Eingabe eines Betrags in Euro zu Cent, ohne Gleitkommazahlen (AK-F4-1b). */
export function parseAmount(input: string): Amount {
  if (input.length > MAX_INPUT) return invalid(INVALID);
  let text = input.trim();
  if (text.endsWith('€')) text = text.slice(0, -1).trim();
  const match = GROUPED.exec(text) ?? PLAIN.exec(text);
  if (!match) return invalid(rejection(text));
  const [, euros = '', fraction = ''] = match;
  const cents = Number(euros.replaceAll('.', '')) * 100 + Number(fraction.padEnd(2, '0'));
  if (cents > MAX_CENTS) return invalid(TOO_LARGE);
  return cents > 0 ? { ok: true, cents } : invalid(INVALID);
}

const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

/** „1.234,56 €“, negativ mit echtem Minuszeichen (U+2212). */
export function formatEuro(cents: number): string {
  return EURO.format(cents / 100).replace('-', '\u2212');
}

/** „1234,56“ zum Vorbelegen eines Eingabefelds. */
export function amountInput(cents: number): string {
  const digits = String(cents).padStart(3, '0');
  return `${digits.slice(0, -2)},${digits.slice(-2)}`;
}
