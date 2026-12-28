import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { Wg } from '../../api/types';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/Field';
import { InviteCode } from '../../components/InviteCode';
import { useToast } from '../../components/toastContext';
import { errorMessage } from '../../api/client';
import { useSession } from '../../lib/session';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { CreateForm, JoinForm } from './WgForms';

/** Nach dem Gründen: den Code zeigen, bevor es in die App geht (AK-A-4a). */
function Created({ wg }: { wg: Wg }) {
  const { refresh } = useSession();
  const heading = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => heading.current?.focus(), []);

  async function enter() {
    setBusy(true);
    await refresh();
  }

  return (
    <div className="wg-onboarding__box">
      <h1 ref={heading} tabIndex={-1}>
        {wg.name} ist bereit
      </h1>
      <p className="wg-step">Fertig</p>
      <p className="wg-muted">
        Schick diesen Code an deine Mitbewohner, damit sie beitreten können.
      </p>
      <InviteCode code={wg.inviteCode} large />
      <Button wide busy={busy} onClick={() => void enter()}>
        Los geht’s
      </Button>
    </div>
  );
}

function Choose({ onCreated }: { onCreated: (wg: Wg) => void }) {
  const { state, refresh, logout } = useSession();
  const showToast = useToast();
  const [error, setError] = useState<string | null>(null);
  const name = state.status === 'noWg' ? state.user.name : '';

  async function joined(wg: Wg) {
    showToast({ message: `Willkommen in der ${wg.name}!` });
    await refresh();
  }

  return (
    <div className="wg-onboarding__box wg-onboarding__box--wide">
      <h1>Hallo {name}! Wo wohnst du?</h1>
      <p className="wg-step">Schritt 2 von 2</p>
      <div className="wg-columns">
        <JoinForm onDone={joined} />
        <CreateForm onDone={onCreated} />
      </div>
      <FormAlert message={error} />
      <div className="wg-row">
        <button
          type="button"
          className="wg-link"
          onClick={() => void logout().catch((failure: unknown) => setError(errorMessage(failure)))}
        >
          Abmelden
        </button>
        <Link className="wg-link" to="/datenschutz">
          Datenschutz und Konto
        </Link>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  const [created, setCreated] = useState<Wg | null>(null);
  useDocumentTitle('Deine WG');
  return (
    <main className="wg-onboarding">
      {created ? <Created wg={created} /> : <Choose onCreated={setCreated} />}
    </main>
  );
}
