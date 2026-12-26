import type { AuthProvider } from '../../api/types';

export const PROVIDER_NAMES: Record<AuthProvider, string> = { apple: 'Apple', google: 'Google' };

/**
 * Andockstelle für #19: Dort holt die App beim Anbieter das ID-Token und schickt es an
 * POST /api/auth/social. Bis dahin sagt die App ehrlich, dass es noch nicht geht.
 */
export function socialUnavailableMessage(provider: AuthProvider): string {
  return `Die Anmeldung mit ${PROVIDER_NAMES[provider]} ist in dieser Version noch nicht eingebaut. Melde dich bitte mit E-Mail und Passwort an.`;
}
