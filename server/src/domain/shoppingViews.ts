/** Sichtbare Einkaufsartikel in der Form des API-Vertrags, für Einkauf und Datenauskunft. */
import type { Db } from '../db/database.js';
import { listMembers, personResolver, type PersonRef } from './members.js';

export interface ShoppingItemView {
  id: number;
  name: string;
  quantity: string;
  inCart: boolean;
  addedBy: PersonRef;
  createdAt: string;
}

interface ItemRow extends Omit<ShoppingItemView, 'inCart' | 'addedBy'> {
  inCart: number;
  addedBy: number;
}

/** Neueste zuerst; `itemId` wählt einen Artikel, `addedBy` die einer Person. */
export function selectShoppingItems(
  db: Db,
  wgId: number,
  only: { itemId?: number; addedBy?: number } = {},
): ShoppingItemView[] {
  const person = personResolver(listMembers(db, wgId));
  const rows = db
    .prepare(
      `SELECT id, name, quantity, in_cart AS inCart, added_by AS addedBy, created_at AS createdAt
       FROM shopping_items
       WHERE wg_id = @wgId AND deleted_at IS NULL
         AND (@itemId IS NULL OR id = @itemId) AND (@addedBy IS NULL OR added_by = @addedBy)
       ORDER BY created_at DESC, id DESC`,
    )
    .all({ wgId, itemId: only.itemId ?? null, addedBy: only.addedBy ?? null }) as ItemRow[];
  return rows.map((r) => ({ ...r, inCart: r.inCart === 1, addedBy: person(r.addedBy) }));
}
