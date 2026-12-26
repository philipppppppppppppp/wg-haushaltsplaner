/** Passwörter nach docs/sicherheit/login-konzept.md Abschnitt 1: scrypt aus node:crypto. */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { COMMON_PASSWORDS } from './common-passwords.js';

const PARAMS = { N: 2 ** 17, r: 8, p: 1 } as const;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const MAX_MEMORY = 256 * 1024 * 1024;
const PREFIX = `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$`;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Deutsche Dauerbrenner, die in der englisch geprägten Liste zu weit hinten stehen. */
const GERMAN = [
  'passwort',
  'passwort1',
  'passwort12',
  'passwort123',
  'passwort1234',
  'passwort!',
  'passw0rt',
  'kennwort',
  'kennwort1',
  'kennwort123',
  'hallo123',
  'hallo1234',
  'hallo12345',
  'schatz123',
  'geheim123',
  'willkommen',
  'willkommen1',
  'sommer2026',
  'winter2026',
  'qwertz123',
  'qwertzuiop',
  'ichliebedich',
  'wgplaner1',
  'wgplaner123',
];

const common = new Set([...COMMON_PASSWORDS.split('\n').filter(Boolean), ...GERMAN]);

interface Params {
  N: number;
  r: number;
  p: number;
}

function derive(password: string, salt: Buffer, length: number, params: Params): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, length, { ...params, maxmem: MAX_MEMORY }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** Format: scrypt$N$r$p$salt$hash (Salt und Hash in Base64). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt, KEY_LENGTH, PARAMS);
  return `${PREFIX}${salt.toString('base64')}$${key.toString('base64')}`;
}

async function matches(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  if (expected.length === 0) return false;
  const params = { N: Number(n), r: Number(r), p: Number(p) };
  const actual = await derive(password, Buffer.from(salt, 'base64'), expected.length, params);
  return timingSafeEqual(actual, expected);
}

/**
 * Prüft ein Passwort. Ohne gespeicherten Hash (unbekannte E-Mail, Konto nur mit Apple oder Google)
 * wird trotzdem gerechnet, damit die Antwortzeit nichts verrät.
 */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (stored === null) {
    await derive(password, randomBytes(SALT_LENGTH), KEY_LENGTH, PARAMS);
    return false;
  }
  return matches(password, stored);
}

/** Wurde der Hash mit älteren Parametern erzeugt? Dann beim Anmelden neu hashen. */
export function needsRehash(stored: string): boolean {
  return !stored.startsWith(PREFIX);
}

/**
 * Regeln für NEUE Passwörter (Registrieren, Ändern). Beim Anmelden und für die Demo-Daten gelten sie
 * nicht: `passwort123` aus dem Seed steht auf der Sperrliste und lässt sich nicht neu vergeben.
 * Liefert die Meldung für das Feld oder null.
 */
export function newPasswordProblem(password: string): string | null {
  const length = [...password].length;
  if (length < PASSWORD_MIN) return `Bitte nimm mindestens ${PASSWORD_MIN} Zeichen.`;
  if (length > PASSWORD_MAX) return `Bitte nimm höchstens ${PASSWORD_MAX} Zeichen.`;
  if (common.has(password.toLowerCase())) {
    return 'Dieses Passwort ist zu häufig. Wähle ein anderes.';
  }
  return null;
}
