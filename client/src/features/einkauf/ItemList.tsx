/* Artikelzeilen für „Noch zu kaufen“ und „Im Korb“ (AK-F6-1c). */
import type { ShoppingItem } from '../../api/types';
import { IconButton } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { useMember } from '../../lib/session';

export interface ItemActions {
  onToggle: (item: ShoppingItem) => void;
  onRemove: (item: ShoppingItem) => void;
  isBusy: (item: ShoppingItem) => boolean;
}

function Row({ item, onToggle, onRemove, isBusy }: ItemActions & { item: ShoppingItem }) {
  const { user } = useMember();
  const by = item.addedBy.id === user.id ? 'dir' : item.addedBy.name;
  return (
    <li className={item.inCart ? 'wg-item is-done' : 'wg-item'}>
      <button
        type="button"
        className="wg-check"
        aria-pressed={item.inCart}
        aria-label={`${item.name} ${item.inCart ? 'zurück auf die Liste' : 'in den Korb'}`}
        aria-busy={isBusy(item) || undefined}
        data-item={item.id}
        onClick={() => onToggle(item)}
      >
        <Icon name="check" />
      </button>
      <div className="wg-item__text">
        <span className="wg-item__title">{item.name}</span>
        <span className="wg-meta">
          {item.quantity && `${item.quantity} · `}von {by}
        </span>
      </div>
      <div className="wg-item__actions">
        <IconButton icon="x" label={`${item.name} entfernen`} onClick={() => onRemove(item)} />
      </div>
    </li>
  );
}

export function ItemList({ items, ...actions }: ItemActions & { items: ShoppingItem[] }) {
  return (
    <ul className="wg-list">
      {items.map((item) => (
        <Row key={item.id} item={item} {...actions} />
      ))}
    </ul>
  );
}
