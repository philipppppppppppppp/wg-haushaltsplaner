/* Artikel hinzufügen, auch per Schnellvorschlag (AK-F6-1a, 1b). */
import { useId } from 'react';
import { addShoppingItem } from '../../api/shopping';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/Field';
import { Icon } from '../../components/Icons';
import { dataChanged } from '../../lib/changes';
import { useAction } from '../../lib/useAction';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';

type Values = { name: string; quantity: string };

function validate({ name, quantity }: Values): FieldErrors {
  const errors: FieldErrors = {};
  if (name.length > 40) errors.name = 'Kürze den Artikel auf höchstens 40 Zeichen.';
  else if (!name.trim()) errors.name = 'Schreib hinein, was fehlt, zum Beispiel „Milch“.';
  if (quantity.length > 12) errors.quantity = 'Kürze die Menge auf höchstens 12 Zeichen.';
  return errors;
}

export function AddForm() {
  const id = useId();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate,
    send: async ({ name, quantity }) => {
      await addShoppingItem({
        name: name.trim(),
        ...(quantity.trim() && { quantity: quantity.trim() }),
      });
      // Bereit für den nächsten Artikel.
      formRef.current?.reset();
      formRef.current?.querySelector('input')?.focus();
      dataChanged();
    },
  });
  const describe = (field: keyof Values) => ({
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? `${id}-${field}` : undefined,
  });

  return (
    <div className="wg-stack">
      <form className="wg-card wg-add" ref={formRef} onSubmit={onSubmit} noValidate>
        <input
          className="wg-input"
          name="name"
          aria-label="Artikel"
          placeholder="Was fehlt?"
          maxLength={40}
          autoComplete="off"
          {...describe('name')}
        />
        <input
          className="wg-input"
          name="quantity"
          aria-label="Menge"
          placeholder="Menge"
          maxLength={12}
          autoComplete="off"
          {...describe('quantity')}
        />
        <Button type="submit" busy={busy} aria-label="Hinzufügen">
          <Icon name="plus" />
          <span className="wg-add__label">Hinzufügen</span>
        </Button>
      </form>
      {(['name', 'quantity'] as const).map(
        (field) =>
          fieldErrors[field] && (
            <p key={field} className="wg-field-error" id={`${id}-${field}`}>
              {fieldErrors[field]}
            </p>
          ),
      )}
      <FormAlert message={formError} />
    </div>
  );
}

export function QuickPicks({ suggestions }: { suggestions: string[] }) {
  const { run, busy } = useAction();
  if (suggestions.length === 0) return null;
  const add = (name: string) =>
    run(name, async () => {
      await addShoppingItem({ name });
      return { message: `${name} steht auf der Liste.` };
    });
  return (
    <div className="wg-chips" role="group" aria-label="Schnell hinzufügen">
      {suggestions.map((name) => (
        <button
          key={name}
          type="button"
          className="wg-filter"
          disabled={busy.has(name)}
          onClick={() => void add(name)}
        >
          <Icon name="plus" />
          {name}
        </button>
      ))}
    </div>
  );
}
