import type { Category } from '../../api/types';

/** Reihenfolge wie im Prototyp. */
export const CATEGORIES: readonly { id: Category; label: string }[] = [
  { id: 'rent', label: 'Miete' },
  { id: 'utilities', label: 'Nebenkosten' },
  { id: 'groceries', label: 'Lebensmittel' },
  { id: 'household', label: 'Haushalt' },
  { id: 'leisure', label: 'Freizeit' },
  { id: 'other', label: 'Sonstiges' },
];

export const categoryOf = (id: Category) => CATEGORIES.find((category) => category.id === id)!;
