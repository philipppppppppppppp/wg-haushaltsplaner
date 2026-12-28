/* Konto endgültig löschen (US-D-2). Kein Rückgängig, deshalb Passwort oder „LÖSCHEN“. */
import { deleteAccount } from '../../api/account';
import type { User } from '../../api/types';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { Field, FormAlert } from '../../components/Field';
import { useSession } from '../../lib/session';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';
import { removeSavedExport } from './download';

const WORD = 'LÖSCHEN';

type Values = { password?: string; confirm?: string };

function validate({ password, confirm }: Values): FieldErrors {
  if (password === '') return { password: 'Bitte gib dein Passwort ein.' };
  if (confirm !== undefined && confirm.trim() !== WORD) {
    return { confirm: `Tippe genau das Wort ${WORD} ein, in Großbuchstaben.` };
  }
  return {};
}

function Proof({ hasPassword, errors }: { hasPassword: boolean; errors: FieldErrors }) {
  if (hasPassword) {
    return (
      <Field
        label="Dein Passwort"
        type="password"
        name="password"
        autoComplete="current-password"
        maxLength={128}
        error={errors.password}
        data-autofocus
      />
    );
  }
  return (
    <Field
      label={`Tippe ${WORD} zur Bestätigung`}
      name="confirm"
      autoComplete="off"
      autoCapitalize="characters"
      maxLength={20}
      error={errors.confirm}
      data-autofocus
    />
  );
}

export function DeleteDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const { accountDeleted } = useSession();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate,
    fieldFor: {
      PASSWORT_FALSCH: 'password',
      BESTAETIGUNG_FEHLT: user.hasPassword ? 'password' : 'confirm',
    },
    send: async ({ password }) => {
      await deleteAccount(user.hasPassword ? { password: password! } : { confirm: WORD });
      await removeSavedExport();
      await accountDeleted();
    },
  });

  return (
    <Dialog title="Konto endgültig löschen?" onClose={onClose}>
      <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
        <p>
          <b>Das lässt sich nicht rückgängig machen.</b>
        </p>
        <ul className="wg-bullets wg-muted">
          <li>Name, E-Mail, Anmeldung und deine Abwesenheiten werden gelöscht.</li>
          <li>Deine offenen Aufgaben gehen an die anderen. Bist du allein, wird die WG gelöscht.</li>
          <li>Ausgaben, Zahlungen und Erledigtes bleiben unter „Ehemaliges Mitglied“.</li>
        </ul>
        {user.providers.includes('apple') && (
          <p className="wg-muted wg-small">
            Den Zugriff für „Mit Apple anmelden“ entfernst du selbst in den Einstellungen deines
            Apple-Kontos.
          </p>
        )}
        {user.hasPassword && (
          <input name="username" autoComplete="username" value={user.email} readOnly hidden />
        )}
        <Proof hasPassword={user.hasPassword} errors={fieldErrors} />
        <FormAlert message={formError} />
        <div className="wg-dialog__actions">
          <Button variant="ghost" onClick={onClose}>
            Abbrechen
          </Button>
          <Button type="submit" variant="danger" busy={busy}>
            Konto endgültig löschen
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
