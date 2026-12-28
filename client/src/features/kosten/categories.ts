import type { Category } from '../../api/types';

/** Reihenfolge wie im Prototyp; `tone` ist die Farbklasse aus den Stilen. */
export const CATEGORIES: readonly { id: Category; label: string; tone: string }[] = [
  { id: 'rent', label: 'Miete', tone: 'wg-cat--miete' },
  { id: 'utilities', label: 'Nebenkosten', tone: 'wg-cat--nebenkosten' },
  { id: 'groceries', label: 'Lebensmittel', tone: 'wg-cat--lebensmittel' },
  { id: 'household', label: 'Haushalt', tone: 'wg-cat--haushalt' },
  { id: 'leisure', label: 'Freizeit', tone: 'wg-cat--freizeit' },
  { id: 'other', label: 'Sonstiges', tone: 'wg-cat--sonstiges' },
];

export const categoryOf = (id: Category) => CATEGORIES.find((category) => category.id === id)!;
