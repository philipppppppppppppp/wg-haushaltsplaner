/* Kleiner Anfang von „Mehr“; #18 ergänzt Menü, WG, Konto und Datenschutz. */
import { useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { Button, buttonClass } from '../../components/Button';
import { Card } from '../../components/Card';
import { FormAlert } from '../../components/Field';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { Segment } from '../../components/Segment';
import { THEME_ICONS } from '../../components/ThemeButton';
import { useToast } from '../../components/toastContext';
import { useMember, useSession } from '../../lib/session';
import { useRequestCounts } from '../../lib/counts';
import { setTheme, THEME_LABELS, useTheme, type Theme } from '../../lib/theme';

const THEMES = (['system', 'light', 'dark'] as const).map((value: Theme) => ({
  value,
  label: THEME_LABELS[value],
  icon: THEME_ICONS[value],
}));

export default function MehrPage() {
  const { user, role } = useMember();
  const { logout } = useSession();
  const showToast = useToast();
  const theme = useTheme();
  const { incomingSwaps, incomingDuels } = useRequestCounts();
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
      <div className="wg-columns">
        {/* Am Handy fehlen „Duelle“ und „Tausch“ in der Leiste unten. */}
        <Card className="wg-only-phone">
          <div className="wg-stack">
            <h2>Duelle</h2>
            <p className="wg-muted">Schere, Stein, Papier um Aufgaben</p>
            <Link className={buttonClass({ variant: 'secondary' })} to="/duelle">
              <Icon name="duel" />
              Zu den Duellen{incomingDuels > 0 && ` (${incomingDuels} für dich)`}
            </Link>
          </div>
        </Card>
        <Card className="wg-only-phone">
          <div className="wg-stack">
            <h2>Tausch</h2>
            <p className="wg-muted">Aufgaben untereinander tauschen</p>
            <Link className={buttonClass({ variant: 'secondary' })} to="/tausch">
              <Icon name="swap" />
              Zum Tausch{incomingSwaps > 0 && ` (${incomingSwaps} für dich)`}
            </Link>
          </div>
        </Card>
        <Card>
          <div className="wg-stack">
            <h2>Dein Konto</h2>
            <div className="wg-person">
              <Avatar person={user} size="large" />
              <div className="wg-person__text">
                <b>{user.name}</b>
                <span className="wg-meta">
                  {user.email} · {role === 'admin' ? 'Admin' : 'Mitglied'}
                </span>
              </div>
            </div>
            <FormAlert message={error} />
            <div className="wg-row">
              <Button variant="ghost" busy={busy} onClick={() => void signOut()}>
                <Icon name="out" />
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
