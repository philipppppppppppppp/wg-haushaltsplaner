/* Seitenwechsel (#94): Bei der Rückkehr steht der letzte Stand sofort da, nie ein veralteter. */
import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { dataChanged } from '../lib/changes';
import { fail, json, mockServer, renderApp } from '../test-utils';
import type { Expense, ExpensePage, ExpenseStats, ShoppingList } from '../api/types';
import { anna } from '../test-fixtures';
import { RETURN_GAP_MS } from '../lib/useRefreshOnReturn';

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

const stats: ExpenseStats = {
  month: '2026-12',
  totalCents: 1000,
  totalWithoutRentCents: 1000,
  myShareCents: 1000,
  byCategory: [],
  byPayer: [],
  history: [],
};
const expenses = (amountCents: number): ExpensePage => {
  const strom: Expense = { id: 1, title: 'Strom', category: 'other', date: '2026-12-20', amountCents, payer: anna, shares: [{ person: anna, amountCents }], myShareCents: amountCents };
  return { months: [{ month: '2026-12', totalCents: amountCents, expenses: [strom] }], olderMonths: 0, nextBefore: null };
};

/** Zurück auf „Kosten“; die neue Liste kommt erst mit `answer`, die Summe mit `answerSum`. */
async function returnToCosts() {
  const server = mockServer({
    'GET /api/expenses': json(expenses(1000)),
    'GET /api/expense-stats': json(stats),
    'GET /api/shopping': json(list('Hafermilch')),
  });
  const { actor, container } = renderApp('/kosten');
  await screen.findByText(/bisher 10,00/);
  await screen.findByRole('button', { name: /Strom/ });
  await actor.click(nav().getByRole('link', { name: 'Einkauf' }));
  await screen.findByText('Hafermilch');
  const later = (route: string) => {
    let answer: (response: Response) => void = () => {};
    server.routes[route] = () => new Promise<Response>((resolve) => (answer = resolve));
    return (response: Response) => act(async () => answer(response));
  };
  const answer = later('GET /api/expenses');
  const answerSum = later('GET /api/expense-stats');
  await actor.click(nav().getByRole('link', { name: 'Kosten' }));
  const page = () => container.querySelector<HTMLElement>('.wg-page')!;
  const hint = () => container.querySelector<HTMLElement>('.wg-stale-hint')!;
  return { actor, page, hint, answer, answerSum };
}

const fresh = () => Response.json(expenses(1000));
const freshSum = () => Response.json(stats);
const broken = () =>
  Response.json({ error: { code: 'INTERNER_FEHLER', message: 'Kaputt.' } }, { status: 500 });
const row = () => screen.queryByRole('button', { name: /Strom/ });

describe('Seite mit dem gemerkten Stand', () => {
  it('ist zu sehen, aber bis zur letzten Antwort nicht bedienbar, die Navigation schon', async () => {
    const { page, answer, answerSum } = await returnToCosts();
    expect(row()).toBeInTheDocument();
    expect(page()).toHaveAttribute('inert');
    expect(page()).toHaveAttribute('aria-busy', 'true');
    expect(nav().getByRole('link', { name: 'Mehr' }).closest('[inert]')).toBeNull();
    await answer(fresh());
    expect(page()).toHaveAttribute('inert');
    await answerSum(freshSum());
    expect(page()).not.toHaveAttribute('inert');
    expect(page()).not.toHaveAttribute('aria-busy');
  });

  it('zeigt erst nach einer Weile, dass noch geladen wird', async () => {
    const { page, hint, answer, answerSum } = await returnToCosts();
    // Der Bereich für die Ansage steht schon vorher da, außerhalb der gesperrten Seite.
    expect(hint()).toHaveAttribute('aria-live', 'polite');
    expect(hint().closest('[inert]')).toBeNull();
    expect(hint()).toBeEmptyDOMElement();
    await waitFor(() => expect(hint()).toHaveTextContent('Lädt …'));
    expect(page()).toHaveAttribute('inert');
    await answer(fresh());
    await answerSum(freshSum());
    expect(hint()).toBeEmptyDOMElement();
  });

  it('verschwindet samt Sperre, wenn das Nachladen scheitert', async () => {
    const { page, answer, answerSum } = await returnToCosts();
    await answerSum(freshSum());
    await answer(broken());
    expect(screen.getByRole('alert')).toHaveTextContent('Kaputt.');
    expect(screen.getByRole('button', { name: 'Erneut versuchen' })).toBeInTheDocument();
    expect(row()).not.toBeInTheDocument();
    expect(page()).not.toHaveAttribute('inert');
  });

  it('bleibt nicht gesperrt, wenn nur die Summe scheitert', async () => {
    const { page, answer, answerSum } = await returnToCosts();
    await answerSum(broken());
    expect(screen.queryByText(/bisher 10,00/)).not.toBeInTheDocument();
    await answer(fresh());
    expect(row()).toBeInTheDocument();
    expect(page()).not.toHaveAttribute('inert');
  });

  it('sperrt beim stillen Nachladen ohne alten Stand nichts, auch mit offenem Dialog', async () => {
    let clock = 0;
    const now = vi.spyOn(Date, 'now').mockImplementation(() => clock);
    const server = mockServer({
      'GET /api/expenses': json(expenses(1000)),
      'GET /api/expense-stats': json(stats),
    });
    const { actor, container } = renderApp('/kosten');
    await actor.click(await screen.findByRole('button', { name: /Strom/ }));
    server.routes['GET /api/expenses'] = () => new Promise<Response>(() => {});
    server.routes['GET /api/expense-stats'] = () => new Promise<Response>(() => {});
    const before = server.calls.length;
    clock += RETURN_GAP_MS;
    act(() => void window.dispatchEvent(new Event('focus')));
    expect(server.calls.length).toBeGreaterThan(before);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(container.querySelector('.wg-page')).not.toHaveAttribute('inert');
    now.mockRestore();
  });

  it('gibt die Sperre beim Weitergehen frei', async () => {
    const { actor, page } = await returnToCosts();
    await actor.click(nav().getByRole('link', { name: 'Mehr' }));
    expect(page()).not.toHaveAttribute('inert');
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
