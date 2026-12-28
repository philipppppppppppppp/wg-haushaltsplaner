/* Name, Passwort und Abmelden. */
import { useState } from 'react';
import { errorMessage } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FormAlert } from '../../components/Field';
import { useToast } from '../../components/toastContext';
import { useMember, useSession } from '../../lib/session';
import { NameDialog } from './NameDialog';
import { PasswordDialog } from './PasswordDialog';

function SignOut({ onEverywhere }: { onEverywhere: () => void }) {
  const { logout } = useSession();
  const showToast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await logout();
      showToast({ message: 'Abgemeldet.' });
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  }

  return (
    <>
      <FormAlert message={error} />
      <div className="wg-signout">
        <Button variant="ghost" busy={busy} onClick={() => void signOut()}>
          Abmelden
        </Button>
        <button type="button" className="wg-link" onClick={onEverywhere}>
          Alle Anmeldungen beenden
        </button>
      </div>
    </>
  );
}

function EverywhereDialog({ onClose }: { onClose: () => void }) {
  const { logoutAll } = useSession();
  const showToast = useToast();
  async function end() {
    await logoutAll();
    showToast({ message: 'Alle Anmeldungen sind beendet.' });
  }
  return (
    <ConfirmDialog
      title="Alle Anmeldungen beenden?"
      text="Du wirst auf allen Geräten abgemeldet, auch auf diesem."
      confirmLabel="Alle beenden"
      variant="primary"
      onConfirm={end}
      onClose={onClose}
    />
  );
}

type Open = 'name' | 'password' | 'everywhere' | null;

export function AccountSection() {
  const { user, role } = useMember();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return (
    <section aria-labelledby="account-title">
      <h2 id="account-title">Dein Konto</h2>
      <div className="wg-person wg-account">
        <Avatar person={user} size="large" />
        <div className="wg-person__text">
          <b>{user.name}</b>
          <span className="wg-meta">
            {user.email}, {role === 'admin' ? 'Admin' : 'Mitglied'}
          </span>
        </div>
      </div>
      <ul className="wg-list">
        <li>
          <button type="button" className="wg-item wg-rowbtn" onClick={() => setOpen('name')}>
            <span className="wg-item__text">
              <b>Name ändern</b>
            </span>
          </button>
        </li>
        {user.hasPassword && (
          <li>
            <button type="button" className="wg-item wg-rowbtn" onClick={() => setOpen('password')}>
              <span className="wg-item__text">
                <b>Passwort ändern</b>
              </span>
            </button>
          </li>
        )}
      </ul>
      <SignOut onEverywhere={() => setOpen('everywhere')} />
      {open === 'name' && <NameDialog onClose={close} />}
      {open === 'password' && <PasswordDialog onClose={close} />}
      {open === 'everywhere' && <EverywhereDialog onClose={close} />}
    </section>
  );
}
