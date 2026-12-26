/* Nachgebildeter Server für Tests. Die Antworten sind gegen die Vertragstypen geprüft. */
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import type { ErrorCode, Me, Overview, Providers, Session, User, Wg } from './api/types';
import { App } from './app/App';

export const user: User = {
  id: 1,
  name: 'Anna',
  email: 'anna@wg.local',
  color: '#2f7d6a',
  hasPassword: true,
  providers: [],
};

export const wg: Wg = {
  id: 1,
  name: 'WG Kastanie',
  inviteCode: 'KASTANIE-7K2QXM',
  members: [
    { id: 1, name: 'Anna', color: '#2f7d6a', role: 'admin', away: false, joinedAt: '2026-12-01T10:00:00.000Z' },
  ],
};

export const meInWg: Me = { user, wg: { id: 1, role: 'admin' } };
export const meWithoutWg: Me = { user, wg: null };
export const session: Session = { user, isNew: false };
export const noProviders: Providers = { google: null, apple: null };

export const overview: Overview = {
  today: '2026-12-26',
  wgName: wg.name,
  counts: { incomingSwaps: 0, incomingDuels: 0 },
  stats: { open: 2, overdue: 0, doneLast7Days: 3 },
  wgTaskCount: 2,
  myTasks: [],
  incomingSwaps: [],
  incomingDuels: [],
  absences: [],
  balanceCents: 0,
  shoppingOpenCount: 0,
  shoppingItems: [],
  recentCompletions: [],
};

export interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
}

type Handler = (call: Call) => Response | Promise<Response>;
export type Routes = Record<string, Handler>;

export const json = (body: unknown, status = 200) => () => Response.json(body, { status });
export const empty = () => () => new Response(null, { status: 204 });
export const fail = (
  status: number,
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
) => json({ error: { code, message, ...(fields && { fields }) } }, status);
export const offline: Handler = () => {
  throw new TypeError('Failed to fetch');
};
export const unauthorized = fail(401, 'NICHT_ANGEMELDET', 'Bitte melde dich an.');

/** Standardantworten: angemeldet als Anna in der WG Kastanie. */
export function mockServer(routes: Routes = {}) {
  const all: Routes = {
    'GET /api/auth/me': json(meInWg),
    'GET /api/auth/providers': json(noProviders),
    'GET /api/wg': json(wg),
    'GET /api/overview': json(overview),
    ...routes,
  };
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    const call: Call = {
      method: init.method ?? 'GET',
      path: url,
      headers: init.headers as Record<string, string>,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    };
    calls.push(call);
    const handler = all[`${call.method} ${call.path}`];
    if (!handler) throw new Error(`Unerwarteter Aufruf: ${call.method} ${call.path}`);
    return handler(call);
  });
  vi.stubGlobal('fetch', fetchMock);
  return {
    calls,
    routes: all,
    sent: (key: string) => calls.filter((c) => `${c.method} ${c.path}` === key),
  };
}

export function renderApp(path = '/') {
  window.history.replaceState(null, '', path);
  return { ...render(<App />), actor: userEvent.setup() };
}
