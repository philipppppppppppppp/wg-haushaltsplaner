/* Passwort ändern, nur für Konten mit Passwort (US-A-7). */
import { changePassword } from '../../api/auth';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field, FormAlert } from '../../components/Field';
import { useToast } from '../../components/toastContext';
import { useMember } from '../../lib/session';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';

type Values = { currentPassword: string; newPassword: string };

function validate({ currentPassword, newPassword }: Values): FieldErrors {
  const errors: FieldErrors = {};
  if (!currentPassword) errors.currentPassword = 'Bitte gib dein bisheriges Passwort ein.';
  if (newPassword.length < 8 || newPassword.length > 128) {
    errors.newPassword = 'Nimm ein Passwort mit 8 bis 128 Zeichen.';
  }
  return errors;
}

export function PasswordDialog({ onClose }: { onClose: () => void }) {
  const { user } = useMember();
  const showToast = useToast();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate,
    fieldFor: { PASSWORT_FALSCH: 'currentPassword' },
    send: async ({ currentPassword, newPassword }) => {
      await changePassword({ currentPassword, newPassword });
      onClose();
      showToast({ message: 'Passwort geändert. Andere Geräte wurden abgemeldet.' });
    },
  });
  return (
    <Dialog title="Passwort ändern" onClose={onClose}>
      <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
        <p className="wg-muted">
          Auf diesem Gerät bleibst du angemeldet. Alle anderen Geräte werden abgemeldet.
        </p>
        {/* Damit Passwort-Manager wissen, zu welchem Konto das Passwort gehört. */}
        <input name="username" autoComplete="username" value={user.email} readOnly hidden />
        <Field
          label="Bisheriges Passwort"
          type="password"
          name="currentPassword"
          autoComplete="current-password"
          maxLength={128}
          error={fieldErrors.currentPassword}
          data-autofocus
        />
        <Field
          label="Neues Passwort"
          type="password"
          name="newPassword"
          autoComplete="new-password"
          maxLength={128}
          hint="Mindestens 8 Zeichen."
          error={fieldErrors.newPassword}
        />
        <FormAlert message={formError} />
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose}>
            Abbrechen
          </Button>
          <Button type="submit" busy={busy}>
            Ändern
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
