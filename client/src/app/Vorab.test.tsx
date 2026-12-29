/* Seitenwechsel (#94): Bei der Rückkehr steht der letzte Stand sofort da, nie ein veralteter. */
import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { dataChanged } from '../lib/changes';
import { fail, json, mockServer, renderApp } from '../test-utils';
import type { Expense, ExpensePage, ShoppingList } from '../api/types';
import { anna } from '../test-fixtures';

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

const expenses = (amountCents: number): ExpensePage => {
  const strom: Expense = { id: 1, title: 'Strom', category: 'other', date: '2026-12-20', amountCents, payer: anna, shares: [{ person: anna, amountCents }], myShareCents: amountCents };
  return { months: [{ month: '2026-12', totalCents: amountCents, expenses: [strom] }], olderMonths: 0, nextBefore: null };
};

/** Zurück auf „Kosten“; die neue Liste kommt erst mit `answer`. */
async function returnToCosts() {
  const server = mockServer({
    'GET /api/expenses': json(expenses(1000)),
    'GET /api/expenses/stats': fail(500, 'INTERNER_FEHLER', 'Ohne Summe.'),
    'GET /api/shopping': json(list('Hafermilch')),
  });
  const { actor } = renderApp('/kosten');
  await screen.findByRole('button', { name: /Strom/ });
  await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
  await screen.findByText('Hafermilch');
  let answer: (response: Response) => void = () => {};
  server.routes['GET /api/expenses'] = () => new Promise<Response>((resolve) => (answer = resolve));
  await actor.click(nav().getByRole('link', { name: 'Kosten' }));
  const row = () => screen.getByRole('button', { name: /Strom/ });
  return { server, actor, row, answer: (response: Response) => answer(response) };
}

/** Die nachgeholten Klicks laufen erst nach dem Zeichnen. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

describe('Öffnen aus dem gemerkten Stand', () => {
  it('wartet auf die Antwort und öffnet dann', async () => {
    const { actor, row, answer } = await returnToCosts();
    await actor.click(row());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    answer(Response.json(expenses(1000)));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('öffnet nie mit altem Betrag: Bei geänderter Zeile tippt man neu', async () => {
    const { actor, row, answer } = await returnToCosts();
    await actor.click(row());
    answer(Response.json(expenses(9000)));
    await screen.findAllByText('90,00 €');
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await actor.click(row());
    expect(within(await screen.findByRole('dialog')).getByLabelText(/Betrag/)).toHaveValue('90,00');
  });

  it('holt nach „Erneut versuchen“ keinen alten Klick nach', async () => {
    const { server, actor, row, answer } = await returnToCosts();
    await actor.click(row());
    answer(Response.json({ error: { code: 'INTERNER_FEHLER', message: 'Kaputt.' } }, { status: 500 }));
    await screen.findByText('Kaputt.');
    await actor.click(row());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    server.routes['GET /api/expenses'] = json(expenses(1000));
    await actor.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    await waitFor(() => expect(screen.queryByText('Kaputt.')).not.toBeInTheDocument());
    await settle();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
