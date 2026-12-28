/* In den Korb, zurück und entfernen mit „Rückgängig“ (AK-F6-1c, 1d). */
import { useEffect, useRef } from 'react';
import { RequestError } from '../../api/client';
import { deleteShoppingItem, moveShoppingItem, restoreShoppingItem } from '../../api/shopping';
import type { Id, ShoppingItem, ShoppingList } from '../../api/types';
import { useToast } from '../../components/toastContext';
import { dataChanged } from '../../lib/changes';
import { conflictMessage, undoWith, useAction } from '../../lib/useAction';

/** Die Zeile wandert in die andere Liste; der Fokus wandert mit (Tastatur, Screenreader). */
function useFollowFocus(list: ShoppingList | null) {
  const moved = useRef<{ id: Id; inCart: boolean } | null>(null);
  useEffect(() => {
    const target = moved.current;
    if (!target || !list?.items.some((i) => i.id === target.id && i.inCart === target.inCart)) return;
    moved.current = null;
    document.querySelector<HTMLElement>(`[data-item="${target.id}"]`)?.focus();
  }, [list]);
  return moved;
}

export function useItemActions(list: ShoppingList | null) {
  const { run, busy } = useAction();
  const showToast = useToast();
  const moved = useFollowFocus(list);

  const toggle = (item: ShoppingItem) =>
    run(String(item.id), async () => {
      moved.current = { id: item.id, inCart: !item.inCart };
      try {
        await moveShoppingItem(item.id, !item.inCart);
      } catch (error) {
        // Nichts ist gewandert: Der Fokus darf später nicht nachspringen.
        moved.current = null;
        throw error;
      }
      return undefined;
    });

  async function remove(item: ShoppingItem) {
    try {
      await deleteShoppingItem(item.id);
      showToast({
        message: 'Von der Liste entfernt.',
        undo: undoWith(() => restoreShoppingItem(item.id)),
      });
    } catch (error) {
      if (!(error instanceof RequestError && error.status === 404)) throw error;
      showToast({ message: conflictMessage(error) });
    } finally {
      dataChanged();
    }
  }

  return { toggle, remove, isBusy: (item: ShoppingItem) => busy.has(String(item.id)) };
}
