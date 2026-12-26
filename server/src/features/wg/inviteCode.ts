/** Einladungscode NAME-XXXXXX (login-konzept.md Abschnitt 8). */
import { randomInt } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type RandomIndex = (max: number) => number;

/** Führendes „WG“ weg, Akzente auflösen, nur A–Z, höchstens 8, sonst „WG“. */
export function codePrefix(wgName: string): string {
  const letters = wgName
    .replace(/^WG\s*/i, '')
    .normalize('NFD')
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 8);
  return letters || 'WG';
}

export function generateInviteCode(wgName: string, random: RandomIndex = randomInt): string {
  const suffix = Array.from({ length: 6 }, () => ALPHABET[random(ALPHABET.length)]).join('');
  return `${codePrefix(wgName)}-${suffix}`;
}

export function normalizeInviteCode(input: string): string {
  return input.trim().toUpperCase();
}
