import { createWg, joinWg } from '../../api/wg';
import type { Wg } from '../../api/types';
import { Button } from '../../components/Button';
import { Field, FormAlert } from '../../components/Field';
import { Icon } from '../../components/Icons';
import { useSubmit } from '../../lib/useSubmit';

interface Props {
  onDone: (wg: Wg) => void | Promise<void>;
}

export function JoinForm({ onDone }: Props) {
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<{ code: string }>({
    validate: ({ code }) =>
      code.trim() ? {} : { code: 'Gib den Einladungscode ein, zum Beispiel WG-7K2QXM.' },
    fieldFor: { CODE_UNBEKANNT: 'code' },
    send: async ({ code }) => onDone(await joinWg(code.trim().toUpperCase())),
  });
  return (
    <form className="wg-card wg-form" noValidate ref={formRef} onSubmit={onSubmit}>
      <h2 className="wg-row">
        <Icon name="key" />
        Einer WG beitreten
      </h2>
      <p className="wg-muted wg-small">Den Code bekommst du von jemandem aus deiner WG.</p>
      <Field
        label="Einladungscode"
        name="code"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        error={fieldErrors.code}
      />
      <FormAlert message={formError} />
      <Button type="submit" wide busy={busy}>
        Beitreten
      </Button>
    </form>
  );
}

export function CreateForm({ onDone }: Props) {
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<{ name: string }>({
    validate: ({ name }) =>
      name.trim() ? {} : { name: 'Gib eurer WG einen Namen, zum Beispiel „WG Gartenstraße“.' },
    send: async ({ name }) => onDone(await createWg(name.trim())),
  });
  return (
    <form className="wg-card wg-form" noValidate ref={formRef} onSubmit={onSubmit}>
      <h2 className="wg-row">
        <Icon name="plus" />
        Neue WG gründen
      </h2>
      <p className="wg-muted wg-small">Du wirst Admin und bekommst einen Code für die anderen.</p>
      <Field label="Name der WG" name="name" maxLength={40} error={fieldErrors.name} />
      <FormAlert message={formError} />
      <Button type="submit" variant="secondary" wide busy={busy}>
        WG gründen
      </Button>
    </form>
  );
}
