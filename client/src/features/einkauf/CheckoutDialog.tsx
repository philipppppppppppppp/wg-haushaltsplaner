/* Einkauf abrechnen (US-F6-2). */
import { RequestError } from '../../api/client';
import { checkoutShopping, undoCheckout } from '../../api/shopping';
import type { ShoppingItem } from '../../api/types';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field, FormAlert } from '../../components/Field';
import { useToast } from '../../components/toastContext';
import { dataChanged } from '../../lib/changes';
import { formatEuro, parseAmount } from '../../lib/money';
import { undoWith } from '../../lib/useAction';
import { useSubmit } from '../../lib/useSubmit';

type Values = { amountCents: string };

export function CheckoutDialog({ items, onClose }: { items: ShoppingItem[]; onClose: () => void }) {
  const showToast = useToast();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate: (values) => {
      const amount = parseAmount(values.amountCents);
      return amount.ok ? {} : { amountCents: amount.message };
    },
    send: async (values) => {
      const amount = parseAmount(values.amountCents);
      try {
        const done = await checkoutShopping({ amountCents: amount.ok ? amount.cents : 0 });
        onClose();
        showToast({
          message: `Einkauf über ${formatEuro(done.expense.amountCents)} gespeichert und auf ${done.expense.shares.length} aufgeteilt.`,
          undo: undoWith(() => undoCheckout(done.checkoutId)),
        });
        dataChanged();
      } catch (error) {
        // Korb inzwischen leer (jemand anderes war schneller): Liste dahinter neu laden.
        if (error instanceof RequestError && error.status === 409) dataChanged();
        throw error;
      }
    },
  });

  return (
    <Dialog title="Einkauf abrechnen" onClose={onClose}>
      <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
        <ul className="wg-chips" aria-label="Im Korb">
          {items.map((item) => (
            <li key={item.id} className="wg-chip">
              {item.name}
            </li>
          ))}
        </ul>
        <Field
          label="Was hast du bezahlt? (in €)"
          name="amountCents"
          inputMode="decimal"
          autoComplete="off"
          maxLength={20}
          placeholder="0,00"
          error={fieldErrors.amountCents}
          data-autofocus
        />
        <p className="wg-meta">
          Wird als Ausgabe „Einkauf“ gespeichert, von dir bezahlt und auf alle in der WG
          aufgeteilt. Die Artikel verschwinden von der Liste.
        </p>
        <FormAlert message={formError} />
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose}>
            Abbrechen
          </Button>
          <Button type="submit" busy={busy}>
            Abrechnen
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
