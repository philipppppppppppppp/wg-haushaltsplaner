/*
 * Einziger Zugang zum Server. Pfade, Methoden, Bodys und Antworten sind aus dem Vertrag
 * (schema.d.ts) typisiert; die Feature-Dateien daneben (auth.ts, wg.ts, …) geben ihnen Namen.
 */
import { clientKind } from '../lib/platform';
import { tokenStore } from './token';
import type { ApiError, ErrorCode, paths } from './types';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type PathWith<M extends Method> = {
  [P in keyof paths]: paths[P][M] extends { responses: unknown } ? P : never;
}[keyof paths];
type Operation<P extends keyof paths, M extends Method> = NonNullable<paths[P][M]>;

type Json<T> = T extends { content: { 'application/json': infer B } } ? B : never;
export type Success<O> = O extends { responses: infer R }
  ? R extends { 200: infer Ok }
    ? Json<Ok>
    : R extends { 201: infer Created }
      ? Json<Created>
      : void
  : never;
type Body<O> = O extends { requestBody?: infer B } ? Json<NonNullable<B>> : never;
type PathParams<O> = O extends { parameters: { path?: infer P } } ? NonNullable<P> : never;
type Query<O> = O extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;

type Part<Name extends string, T> = [T] extends [never]
  ? { [K in Name]?: never }
  : { [K in Name]: T };
type Options<O> = Part<'body', Body<O>> &
  Part<'params', PathParams<O>> & { query?: [Query<O>] extends [never] ? never : Query<O> };
type Args<O> = [Body<O>, PathParams<O>] extends [never, never]
  ? [options?: Options<O>]
  : [options: Options<O>];

/** Codes des Servers, dazu zwei, die nur die App kennt. */
export type RequestCode = ErrorCode | 'NETZ' | 'UNBEKANNT';

export class RequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: RequestCode,
    message: string,
    readonly fields: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = 'RequestError';
  }
}

export const NETWORK_MESSAGE =
  'Keine Verbindung zum Server. Prüfe dein Netz und versuche es erneut.';
const UNKNOWN_MESSAGE =
  'Der Server antwortet gerade nicht richtig. Bitte versuche es in ein paar Minuten erneut.';
const TIMEOUT_MS = 15_000;

interface Listeners {
  /** Die Sitzung gilt nicht (mehr): zur Anmeldung. */
  unauthorized: () => void;
  /** Die Person ist in keiner WG (mehr): zum Onboarding. */
  noWg: () => void;
}
let listeners: Partial<Listeners> = {};

export function setApiListeners(next: Partial<Listeners>): void {
  listeners = next;
}

function notify(code: RequestCode): void {
  if (code === 'NICHT_ANGEMELDET') listeners.unauthorized?.();
  if (code === 'KEINE_WG') listeners.noWg?.();
}

type Values = Record<string, unknown> | undefined;

function buildUrl(path: string, params: Values, query: Values): string {
  const filled = path.replace(/\{(\w+)\}/g, (_, name: string) =>
    encodeURIComponent(String(params?.[name])),
  );
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(name, String(value));
  }
  const suffix = search.size > 0 ? `?${search}` : '';
  return `${import.meta.env.VITE_API_URL ?? ''}${filled}${suffix}`;
}

function buildInit(method: Method, body: unknown): RequestInit {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-WG-Client': clientKind(),
  };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return {
    method: method.toUpperCase(),
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };
}

async function toError(response: Response): Promise<RequestError> {
  const data = (await response.json().catch(() => null)) as ApiError | null;
  const error = data?.error;
  if (!error) return new RequestError(response.status, 'UNBEKANNT', UNKNOWN_MESSAGE);
  return new RequestError(response.status, error.code, error.message, error.fields);
}

export async function request<M extends Method, P extends PathWith<M>>(
  method: M,
  path: P,
  ...[options]: Args<Operation<P, M>>
): Promise<Success<Operation<P, M>>> {
  const { body, params, query } = (options ?? {}) as {
    body?: unknown;
    params?: Values;
    query?: Values;
  };
  let response: Response;
  try {
    response = await fetch(buildUrl(path, params, query), buildInit(method, body));
  } catch {
    throw new RequestError(0, 'NETZ', NETWORK_MESSAGE);
  }
  if (!response.ok) {
    const error = await toError(response);
    notify(error.code);
    throw error;
  }
  if (response.status === 204) return undefined as Success<Operation<P, M>>;
  try {
    return (await response.json()) as Success<Operation<P, M>>;
  } catch {
    throw new RequestError(response.status, 'UNBEKANNT', UNKNOWN_MESSAGE);
  }
}

/** Meldung für Menschen (Q-IA-4). */
export function errorMessage(error: unknown): string {
  return error instanceof RequestError ? error.message : UNKNOWN_MESSAGE;
}
