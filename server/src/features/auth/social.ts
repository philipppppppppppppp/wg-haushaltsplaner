/** Prüfung der ID-Tokens von Apple und Google mit jose (Login-Konzept Abschnitt 6). */
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { AppError } from '../../lib/errors.js';
import { sha256 } from '../../middleware/sessions.js';

export type Provider = 'apple' | 'google';

const PROVIDERS = {
  google: {
    label: 'Google',
    jwks: 'https://www.googleapis.com/oauth2/v3/certs',
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
  },
  apple: {
    label: 'Apple',
    jwks: 'https://appleid.apple.com/auth/keys',
    issuer: ['https://appleid.apple.com'],
  },
};

export const providerLabel = (provider: Provider) => PROVIDERS[provider].label;

export const tokenInvalid = () =>
  new AppError(
    401,
    'TOKEN_UNGUELTIG',
    'Die Anmeldung beim Anbieter hat nicht geklappt. Bitte versuche es noch einmal.',
  );

const unreachable = () =>
  new AppError(
    503,
    'ANBIETER_NICHT_ERREICHBAR',
    'Der Anbieter ist gerade nicht erreichbar. Bitte versuche es in ein paar Minuten erneut.',
  );

/** Netzfehler, Zeitüberschreitung und unbrauchbare Schlüssel-Antwort sind nicht Schuld des Tokens. */
function toAppError(error: unknown): AppError {
  const keysFailed =
    !(error instanceof errors.JOSEError) ||
    error instanceof errors.JWKSTimeout ||
    error.code === 'ERR_JOSE_GENERIC';
  return keysFailed ? unreachable() : tokenInvalid();
}

function nonceMatches(provider: Provider, claim: unknown, nonce: string): boolean {
  return claim === nonce || (provider === 'apple' && claim === sha256(nonce));
}

export interface VerifierDeps {
  now(): Date;
  /** Nur Tests: eigene Schlüssel statt der JWKS der Anbieter. */
  keys?: Partial<Record<Provider, JWTVerifyGetKey>>;
}

export interface VerifyInput {
  provider: Provider;
  idToken: string;
  nonce: string;
}

export function createTokenVerifier(deps: VerifierDeps) {
  const cache = new Map<Provider, JWTVerifyGetKey>();

  function keysFor(provider: Provider): JWTVerifyGetKey {
    const known = deps.keys?.[provider] ?? cache.get(provider);
    if (known) return known;
    const remote = createRemoteJWKSet(new URL(PROVIDERS[provider].jwks), { timeoutDuration: 5000 });
    cache.set(provider, remote);
    return remote;
  }

  /** Liefert die Angaben aus einem gültigen Token. Die Nonce wird hier noch nicht verbraucht. */
  return async function verify(
    { provider, idToken, nonce }: VerifyInput,
    audience: string[],
  ): Promise<JWTPayload & { sub: string }> {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(idToken, keysFor(provider), {
        issuer: PROVIDERS[provider].issuer,
        audience,
        algorithms: ['RS256'],
        clockTolerance: 60,
        requiredClaims: ['exp', 'iat', 'sub'],
        currentDate: deps.now(),
      }));
    } catch (error) {
      throw toAppError(error);
    }
    const { sub } = payload;
    if (!sub || !nonceMatches(provider, payload.nonce, nonce)) throw tokenInvalid();
    return { ...payload, sub };
  };
}
