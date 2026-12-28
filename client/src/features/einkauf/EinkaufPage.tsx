/* Gemeinsame Einkaufsliste (US-F6-1, US-F6-2). */
import { useState } from 'react';
import { getShoppingList } from '../../api/shopping';
import type { ShoppingItem, ShoppingList } from '../../api/types';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../../components/States';
import { useOnDataChange } from '../../lib/changes';
import { useKeepFocus } from '../../lib/useKeepFocus';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { AddForm, QuickPicks } from './AddItem';
import { CheckoutDialog } from './CheckoutDialog';
import { ItemList, type ItemActions } from './ItemList';
import { useItemActions } from './useItemActions';

type Lists = ItemActions & { list: ShoppingList; onCheckout: () => void };

function Items({ list, onCheckout, ...actions }: Lists) {
  const open = list.items.filter((item) => !item.inCart);
  const cart = list.items.filter((item) => item.inCart);
  return (
    <>
      <section className="wg-section">
        <div className="wg-section-head">
          <h2>Noch zu kaufen</h2>
        </div>
        {open.length === 0 ? (
          <EmptyState
            icon="einkauf"
            title={cart.length > 0 ? 'Alles im Korb' : 'Liste ist leer'}
            text="Füge oben hinzu, was fehlt."
          />
        ) : (
          <ItemList items={open} {...actions} />
        )}
      </section>
      {cart.length > 0 && (
        <section className="wg-section">
          <div className="wg-section-head">
            <h2>Im Korb</h2>
            <Chip tone="primary">{cart.length}</Chip>
          </div>
          <ItemList items={cart} {...actions} />
          <Card tone="soft" className="wg-checkout">
            <div>
              <b>Fertig eingekauft?</b>
              <p className="wg-meta">
                Gib den Betrag ein. Er wird als Ausgabe auf alle aufgeteilt.
              </p>
            </div>
            <Button onClick={onCheckout}>
              <Icon name="kosten" />
              Einkauf abrechnen
            </Button>
          </Card>
        </section>
      )}
    </>
  );
}

function counts(list: ShoppingList | null): string | undefined {
  if (!list) return undefined;
  const inCart = list.items.filter((item) => item.inCart).length;
  return `${list.items.length - inCart} offen · ${inCart} im Korb`;
}

type Open = { kind: 'remove'; item: ShoppingItem } | { kind: 'checkout' } | null;

export default function EinkaufPage() {
  const { data, error, loading, reload, refresh } = useLoad(getShoppingList);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);
  const { toggle, remove, isBusy } = useItemActions(data);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  useKeepFocus();

  return (
    <>
      <PageHeader title="Einkaufsliste" text={counts(data)} />
      <AddForm />
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <>
          <QuickPicks suggestions={data.suggestions} />
          <Items
            list={data}
            isBusy={isBusy}
            onToggle={(item) => void toggle(item)}
            onRemove={(item) => setOpen({ kind: 'remove', item })}
            onCheckout={() => setOpen({ kind: 'checkout' })}
          />
        </>
      )}
      {open?.kind === 'remove' && (
        <ConfirmDialog
          title="Artikel entfernen?"
          text={`„${open.item.name}“ verschwindet für alle von der Liste.`}
          confirmLabel="Entfernen"
          onConfirm={() => remove(open.item)}
          onClose={close}
        />
      )}
      {open?.kind === 'checkout' && data && (
        <CheckoutDialog items={data.items.filter((item) => item.inCart)} onClose={close} />
      )}
    </>
  );
}
