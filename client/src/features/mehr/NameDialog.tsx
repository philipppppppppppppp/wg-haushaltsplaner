import { updateMe } from '../../api/auth';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field, FormAlert } from '../../components/Field';
import { useToast } from '../../components/toastContext';
import { dataChanged } from '../../lib/changes';
import { useMember, useSession } from '../../lib/session';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';

type Values = { name: string };

function validate({ name }: Values): FieldErrors {
  if (name.length > 30) return { name: 'Kürze den Namen auf höchstens 30 Zeichen.' };
  return name.trim() ? {} : { name: 'Bitte gib deinen Namen ein.' };
}

export function NameDialog({ onClose }: { onClose: () => void }) {
  const { user } = useMember();
  const { setUser } = useSession();
  const showToast = useToast();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate,
    send: async ({ name }) => {
      const answer = await updateMe(name.trim());
      setUser(answer.user);
      onClose();
      showToast({ message: 'Name geändert.' });
      dataChanged();
    },
  });
  return (
    <Dialog title="Name ändern" onClose={onClose}>
      <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
        <Field
          label="Dein Name"
          name="name"
          defaultValue={user.name}
          maxLength={30}
          autoComplete="nickname"
          hint="So sieht dich deine WG."
          error={fieldErrors.name}
          data-autofocus
        />
        <FormAlert message={formError} />
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose}>
            Abbrechen
          </Button>
          <Button type="submit" busy={busy}>
            Speichern
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
