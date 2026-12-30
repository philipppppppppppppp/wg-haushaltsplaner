/*
 * #94: Weil Seiten ihren letzten Stand merken, muss er bei jedem Wechsel der Anmeldung weg sein,
 * auch wenn der Wechsel in einem anderen Tab passiert oder erst an einer Antwort auffällt.
 */
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getShoppingList } from '../api/shopping';
import type { ShoppingList } from '../api/types';
import { recall } from '../lib/memory';
import { rememberSignedIn } from '../lib/traces';
import {
  fail,
  json,
  meInWg,
  mockServer,
  offline,
  renderApp,
  unauthorized,
  user,
} from '../test-utils';

const list = (name: string): ShoppingList => ({
  items: [{ id: 1, name, quantity: '', inCart: false, createdAt: '2026-12-26T10:00:00.000Z', addedBy: { id: 1, name: 'Anna', color: '#2f7d6a', former: false } }],
  suggestions: [],
});
const nav = () => within(screen.getByRole('navigation', { name: 'Hauptnavigation' }));
const elsewhere = () => window.dispatchEvent(new StorageEvent('storage', { key: 'wg-angemeldet' }));

async function shopping() {
  const server = mockServer({ 'GET /api/shopping': json(list('Hafermilch')) });
  const view = renderApp('/einkauf');
  await screen.findByText('Hafermilch');
  return { server, ...view };
}

describe('Wechsel der Anmeldung in einem anderen Tab', () => {
  it('lässt nach dem Abmelden dort die Eingaben stehen, zeigt danach aber keinen alten Stand', async () => {
    const { server, actor } = await shopping();
    const field = screen.getAllByRole('textbox')[0]!;
    await actor.type(field, 'Nudeln');
    server.routes['GET /api/auth/me'] = unauthorized;
    server.routes['GET /api/shopping'] = unauthorized;
    elsewhere();
    await waitFor(() => expect(server.sent('GET /api/auth/me')).toHaveLength(2));
    expect(field).toHaveValue('Nudeln');
    expect(recall(getShoppingList)).toBeNull();
    // Der nächste Aufruf merkt es.
    await actor.click(nav().getByRole('link', { name: 'Mehr' }));
    await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
  });

  it('meldet sich von der Anmeldeseite aus mit an', async () => {
    const server = mockServer({
      'GET /api/auth/me': unauthorized,
      'GET /api/shopping': json(list('Hafermilch')),
    });
    renderApp('/anmelden');
    await screen.findByRole('heading', { name: 'Willkommen zurück' });
    server.routes['GET /api/auth/me'] = json(meInWg);
    elsewhere();
    expect(await screen.findByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
  });

  it('zeigt bei einer anderen Person nur noch deren Daten', async () => {
    const { server } = await shopping();
    server.routes['GET /api/auth/me'] = json({
      user: { ...user, id: 2, name: 'Bodo' },
      wg: { id: 2, role: 'admin' },
    });
    server.routes['GET /api/shopping'] = json(list('Brot'));
    elsewhere();
    expect(await screen.findByText('Brot')).toBeInTheDocument();
    expect(screen.queryByText('Hafermilch')).not.toBeInTheDocument();
  });

  it('lässt bei derselben Person Eingaben stehen, vergisst aber den Stand', async () => {
    const { server, actor } = await shopping();
    const field = screen.getAllByRole('textbox')[0]!;
    await actor.type(field, 'Nudeln');
    elsewhere();
    await waitFor(() => expect(server.sent('GET /api/auth/me')).toHaveLength(2));
    expect(field).toHaveValue('Nudeln');
    expect(field).toBeInTheDocument();
    expect(recall(getShoppingList)).toBeNull();
  });

  it('bleibt ohne Verbindung auf der Seite, der gemerkte Stand ist trotzdem weg', async () => {
    const { server, actor } = await shopping();
    server.routes['GET /api/auth/me'] = offline;
    server.routes['GET /api/shopping'] = offline;
    elsewhere();
    await waitFor(() => expect(server.sent('GET /api/auth/me')).toHaveLength(2));
    await actor.click(nav().getByRole('link', { name: 'Mehr' }));
    await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
    expect(screen.queryByText('Hafermilch')).not.toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Keine Verbindung');
  });
});

describe('Sitzung endet ohne eigene Änderung', () => {
  it.each([
    ['abgelaufen', unauthorized],
    ['nicht mehr in der WG', fail(409, 'KEINE_WG', 'Du bist in keiner WG.')],
  ])('%s: der gemerkte Stand ist weg', async (_, answer) => {
    const { server, actor } = await shopping();
    expect(recall(getShoppingList)).not.toBeNull();
    server.routes['GET /api/wg'] = answer;
    await actor.click(nav().getByRole('link', { name: 'Mehr' }));
    await waitFor(() => expect(screen.queryByRole('navigation')).not.toBeInTheDocument());
    expect(recall(getShoppingList)).toBeNull();
  });
});

describe('Merker für andere Tabs', () => {
  const marker = () => localStorage.getItem('wg-angemeldet');

  it('bleibt beim Neustart gleich und ist nach jeder neuen Anmeldung anders', () => {
    rememberSignedIn(true, true);
    const first = marker();
    rememberSignedIn(true);
    expect(marker()).toBe(first);
    rememberSignedIn(true, true);
    expect(marker()).not.toBe(first);
    expect(marker()).not.toContain(String(meInWg.user.email));
  });

  it('ist nach der Anmeldung ein neuer Wert, auch wenn inzwischen einer da war', async () => {
    const server = mockServer({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/login': json({ user, isNew: false }),
    });
    const { actor } = renderApp('/anmelden');
    await screen.findByRole('heading', { name: 'Willkommen zurück' });
    localStorage.setItem('wg-angemeldet', 'fremd');
    server.routes['GET /api/auth/me'] = json(meInWg);
    await actor.type(screen.getByLabelText('E-Mail'), 'anna@wg.local');
    await actor.type(screen.getByLabelText('Passwort'), 'geheim-geheim');
    await actor.click(screen.getByRole('button', { name: 'Anmelden' }));
    await waitFor(() => expect(marker()).not.toBe('fremd'));
  });
});
