/** Rechnen mit ganzen Cent: Aufteilung (R7) und Ausgleichsvorschlag (R9). Nie wird gerundet. */
import { AppError } from '../lib/errors.js';

export const MAX_AMOUNT_CENTS = 10_000_000;

export interface Share {
  userId: number;
  amountCents: number;
}

export interface UserBalance {
  userId: number;
  /** Positiv: bekommt Geld. */
  balanceCents: number;
}

export interface Transfer {
  fromUserId: number;
  toUserId: number;
  amountCents: number;
}

/** AK-F4-1a, AK-F6-2b: 1 bis 10.000.000 ganze Cent, sonst 400. */
export function assertAmountCents(amountCents: number): void {
  if (Number.isInteger(amountCents) && amountCents >= 1 && amountCents <= MAX_AMOUNT_CENTS) return;
  throw new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', {
    amountCents: 'Gib einen Betrag zwischen 0,01 € und 100.000,00 € ein, z. B. 12,50.',
  });
}

/**
 * R7: Grundanteil abgerundet, die Restcents je 1 Cent an die ersten Beteiligten.
 * `userIds` muss schon in Mitgliederreihenfolge sein.
 */
export function splitCents(amountCents: number, userIds: readonly number[]): Share[] {
  const rest = amountCents % userIds.length;
  const base = (amountCents - rest) / userIds.length;
  return userIds.map((userId, i) => ({ userId, amountCents: base + (i < rest ? 1 : 0) }));
}

/** Index des größten Betrags; bei Gleichstand der erste, also die Mitgliederreihenfolge. */
function largest(amounts: readonly number[]): number {
  return amounts.reduce((best, amount, i) => (amount > amounts[best]! ? i : best), 0);
}

/**
 * R9: Wiederholt zahlt die Person mit den größten Schulden an die mit dem größten Guthaben den
 * kleineren Betrag. `balances` in Mitgliederreihenfolge, Summe 0. Höchstens n − 1 Zahlungen.
 */
export function suggestTransfers(balances: readonly UserBalance[]): Transfer[] {
  const creditors = balances.filter((b) => b.balanceCents > 0);
  const debtors = balances.filter((b) => b.balanceCents < 0);
  const credit = creditors.map((b) => b.balanceCents);
  const debt = debtors.map((b) => -b.balanceCents);
  const transfers: Transfer[] = [];
  while (credit.some((v) => v > 0) && debt.some((v) => v > 0)) {
    const to = largest(credit);
    const from = largest(debt);
    const amountCents = Math.min(credit[to]!, debt[from]!);
    credit[to]! -= amountCents;
    debt[from]! -= amountCents;
    transfers.push({
      fromUserId: debtors[from]!.userId,
      toUserId: creditors[to]!.userId,
      amountCents,
    });
  }
  return transfers;
}
