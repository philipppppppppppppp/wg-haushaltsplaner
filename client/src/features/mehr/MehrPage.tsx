/* Kleiner Anfang von „Mehr“; #18 ergänzt Menü, WG, Konto und Datenschutz. */
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { FormAlert } from '../../components/Field';
import { PageHeader } from '../../components/PageHeader';
import { Segment } from '../../components/Segment';
import { useToast } from '../../components/toastContext';
import { useMember, useSession } from '../../lib/session';
import { useRequestCounts } from '../../lib/counts';
import { setTheme, THEME_LABELS, useTheme, type Theme } from '../../lib/theme';

const THEMES = (['system', 'light', 'dark'] as const).map((value: Theme) => ({
  value,
  label: THEME_LABELS[value],
}));

interface RowProps {
  to: string;
  label: string;
  count: number;
  text: string;
}

/**
 * Ganze Zeile als Link; vorgelesen heißt er wie der Titel, der Satz beschreibt ihn. Der Satz ist
 * im Link ausgeblendet, damit er nicht zum sichtbaren Namen zählt (axe: label-content-name-mismatch).
 */
function AreaRow({ to, label, count, text }: RowProps) {
  const id = useId();
  return (
    <li>
      <Link className="wg-rowbtn" to={to} aria-labelledby={`${id}-name`} aria-describedby={`${id}-text`}>
        <span className="wg-rowbtn__text">
          <b id={`${id}-name`}>
            {label}
            {count > 0 && ` (${count} für dich)`}
          </b>
          <span className="wg-meta" id={`${id}-text`} aria-hidden="true">
            {text}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Am Handy fehlen „Duelle“ und „Tausch“ in der Leiste unten. */
function PhoneLinks() {
  const { incomingSwaps, incomingDuels } = useRequestCounts();
  return (
    <ul className="wg-list wg-only-phone">
      <AreaRow to="/duelle" label="Zu den Duellen" count={incomingDuels} text="Schere, Stein, Papier um Aufgaben" />
      <AreaRow to="/tausch" label="Zum Tausch" count={incomingSwaps} text="Aufgaben untereinander tauschen" />
    </ul>
  );
}

export default function MehrPage() {
  const { user, role } = useMember();
  const { logout } = useSession();
  const showToast = useToast();
  const theme = useTheme();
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
      <PageHeader title="Mehr" text="Konto und Einstellungen" />
      <PhoneLinks />
      <div className="wg-columns">
        <Card>
          <div className="wg-stack">
            <h2>Dein Konto</h2>
            <div className="wg-person">
              <Avatar person={user} size="large" />
              <div className="wg-person__text">
                <b>{user.name}</b>
                <span className="wg-meta">
                  {user.email}, {role === 'admin' ? 'Admin' : 'Mitglied'}
                </span>
              </div>
            </div>
            <FormAlert message={error} />
            <div className="wg-row">
              <Button variant="ghost" busy={busy} onClick={() => void signOut()}>
                Abmelden
              </Button>
            </div>
          </div>
        </Card>
        <Card>
          <div className="wg-stack">
            <h2>Darstellung</h2>
            <Segment label="Darstellung" options={THEMES} value={theme} onChange={setTheme} />
            <p className="wg-muted wg-small">„System“ folgt der Einstellung deines Geräts.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
