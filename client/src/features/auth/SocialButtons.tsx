import { useState } from 'react';
import { getProviders } from '../../api/auth';
import type { AuthProvider } from '../../api/types';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/Field';
import { useLoad } from '../../lib/useLoad';
import { PROVIDER_NAMES, socialUnavailableMessage } from './social';

const ORDER: AuthProvider[] = ['apple', 'google'];

/** Nur eingerichtete Anbieter (AK-A-2a). Lädt die Liste nicht, bleibt die E-Mail-Anmeldung. */
export function SocialButtons() {
  const { data } = useLoad(getProviders);
  const [message, setMessage] = useState<string | null>(null);
  const active = ORDER.filter((provider) => data?.[provider]);
  if (active.length === 0) return null;
  return (
    <>
      {active.map((provider) => (
        <Button
          key={provider}
          wide
          className={`wg-btn--${provider}`}
          onClick={() => setMessage(socialUnavailableMessage(provider))}
        >
          Mit {PROVIDER_NAMES[provider]} anmelden
        </Button>
      ))}
      <FormAlert message={message} />
      <div className="wg-divider">oder mit E-Mail</div>
    </>
  );
}
