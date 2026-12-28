/* Seitenwechsel (#94): Bei der Rückkehr steht der letzte Stand sofort da, nie ein veralteter. */
import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { dataChanged } from '../lib/changes';
import { fail, json, mockServer, renderApp } from '../test-utils';
import type { ShoppingList } from '../api/types';

const list = (name: string): ShoppingList => ({
  items: [{ id: 1, name, quantity: '', inCart: false, createdAt: '2026-12-26T10:00:00.000Z', addedBy: { id: 1, name: 'Anna', color: '#2f7d6a', former: false } }],
  suggestions: [],
});
const nav = () => within(screen.getByRole('navigation', { name: 'Hauptnavigation' }));

async function visitTwice() {
  const server = mockServer({ 'GET /api/shopping': json(list('Hafermilch')) });
  const view = renderApp('/einkauf');
  await screen.findByText('Hafermilch');
  await view.actor.click(nav().getByRole('link', { name: 'Mehr' }));
  await screen.findByRole('heading', { name: 'Mehr' });
  return { server, ...view };
}

describe('Rückkehr auf eine Seite', () => {
  it('zeigt sofort den letzten Stand und lädt still neu', async () => {
    const { server, actor } = await visitTwice();
    let answer = () => {};
    server.routes['GET /api/shopping'] = () =>
      new Promise<Response>((resolve) => (answer = () => resolve(Response.json(list('Brot')))));
    await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
    expect(screen.getByText('Hafermilch')).toBeInTheDocument();
    answer();
    expect(await screen.findByText('Brot')).toBeInTheDocument();
  });

  it('zeigt nach einer eigenen Änderung keinen alten Stand', async () => {
    const { server, actor } = await visitTwice();
    dataChanged();
    server.routes['GET /api/shopping'] = () => new Promise<Response>(() => {});
    await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
    expect(screen.queryByText('Hafermilch')).not.toBeInTheDocument();
  });

  it('sagt, wenn das Nachladen scheitert', async () => {
    const { server, actor } = await visitTwice();
    server.routes['GET /api/shopping'] = fail(500, 'INTERNER_FEHLER', 'Etwas ist schiefgegangen.');
    await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Etwas ist schiefgegangen.');
  });
});

describe('Vorabladen der Bereiche', () => {
  it('unterbleibt bei „Datensparen“, die Seite öffnet trotzdem', async () => {
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { connection: { saveData: true } }));
    const { actor } = await visitTwice();
    await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
    expect(await screen.findByText('Hafermilch')).toBeInTheDocument();
  });
});
