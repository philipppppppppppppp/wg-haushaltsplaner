import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Checkout, ShoppingItem, ShoppingList } from '../../api/types';
import { dataChanged } from '../../lib/changes';
import { anna, ben, fullWg } from '../../test-fixtures';
import { empty, fail, json, mockServer, offline, renderApp, type Routes } from '../../test-utils';

const item = (values: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id: 71,
  name: 'Hafermilch',
  quantity: '2 l',
  inCart: false,
  addedBy: ben,
  createdAt: '2026-12-26T12:00:00.000Z',
  ...values,
});
const bread = item({ id: 72, name: 'Brot', quantity: '', inCart: true, addedBy: anna });
const list: ShoppingList = { items: [item(), bread], suggestions: ['Milch', 'Eier'] };

const checkout: Checkout = {
  checkoutId: 91,
  expense: {
    id: 51,
    title: 'Einkauf: Brot',
    category: 'groceries',
    date: '2026-12-26',
    amountCents: 1000,
    payer: anna,
    shares: [
      { person: anna, amountCents: 500 },
      { person: ben, amountCents: 500 },
    ],
    myShareCents: 500,
  },
  removedCount: 1,
  undoUntil: '2026-12-26T12:10:00.000Z',
};
const undoUntil = { undoUntil: '2026-12-26T12:10:00.000Z' };
const dialog = () => within(screen.getByRole('dialog'));

async function open(routes: Routes = {}) {
  const mock = mockServer({
    'GET /api/wg': json(fullWg()),
    'GET /api/shopping': json(list),
    ...routes,
  });
  const view = renderApp('/einkauf');
  await screen.findByRole('heading', { name: 'Noch zu kaufen' });
  return { server: mock, ...view };
}

describe('Liste pflegen (US-F6-1)', () => {
  it('AK-F6-1a fügt Artikel mit Menge hinzu und zeigt, von wem er ist', async () => {
    const { actor, server: mock } = await open({ 'POST /api/shopping/items': json(item(), 201) });
    expect(screen.getByText('2 l · von Ben')).toBeInTheDocument();
    await actor.type(screen.getByLabelText('Artikel'), ' Reis ');
    await actor.type(screen.getByLabelText('Menge'), '1 kg{Enter}');
    expect(mock.sent('POST /api/shopping/items')[0]?.body).toEqual({
      name: 'Reis',
      quantity: '1 kg',
    });
    expect(screen.getByLabelText('Artikel')).toHaveValue('');
    expect(screen.getByLabelText('Artikel')).toHaveFocus();
  });

  it('AK-F6-1a meldet einen leeren Artikel und sendet nichts', async () => {
    const { actor, server: mock } = await open();
    await actor.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(screen.getByLabelText('Artikel')).toHaveAccessibleDescription(/Schreib hinein/);
    expect(mock.sent('POST /api/shopping/items')).toHaveLength(0);
  });

  it('AK-F6-1b fügt einen Schnellvorschlag mit einem Tap hinzu', async () => {
    const { actor, server: mock } = await open({ 'POST /api/shopping/items': json(item(), 201) });
    await actor.click(screen.getByRole('button', { name: 'Milch' }));
    expect(await screen.findByText('Milch steht auf der Liste.')).toBeInTheDocument();
    expect(mock.sent('POST /api/shopping/items')[0]?.body).toEqual({ name: 'Milch' });
  });

  const focused = (name: string, level: number) =>
    waitFor(() => expect(screen.getByRole('heading', { level, name })).toHaveFocus());

  it('AK-F6-1b lässt den Fokus nach dem Schnellvorschlag auf der Überschrift', async () => {
    const { actor, server: mock } = await open({ 'POST /api/shopping/items': json(item(), 201) });
    mock.routes['GET /api/shopping'] = json({ ...list, suggestions: ['Eier'] });
    await actor.click(screen.getByRole('button', { name: 'Milch' }));
    await focused('Einkaufsliste', 1);
  });

  it('AK-F6-1d lässt den Fokus nach dem Entfernen auf der Abschnittsüberschrift', async () => {
    const { actor, server: mock } = await open({
      'DELETE /api/shopping/items/71': json(undoUntil),
    });
    await actor.click(screen.getByRole('button', { name: 'Hafermilch entfernen' }));
    mock.routes['GET /api/shopping'] = json({ ...list, items: [bread] });
    await actor.click(dialog().getByRole('button', { name: 'Entfernen' }));
    await focused('Noch zu kaufen', 2);
  });

  it('AK-F6-1c legt in den Korb, zählt beides und nimmt den Fokus mit', async () => {
    const { actor, server: mock } = await open({
      'PATCH /api/shopping/items/71': json(item({ inCart: true })),
    });
    expect(screen.getByText('1 offen · 1 im Korb')).toBeInTheDocument();
    mock.routes['GET /api/shopping'] = json({
      items: [item({ inCart: true }), bread],
      suggestions: [],
    });
    await actor.click(screen.getByRole('button', { name: 'Hafermilch in den Korb' }));
    expect(await screen.findByText('0 offen · 2 im Korb')).toBeInTheDocument();
    expect(mock.sent('PATCH /api/shopping/items/71')[0]?.body).toEqual({ inCart: true });
    expect(screen.getByRole('button', { name: 'Hafermilch zurück auf die Liste' })).toHaveFocus();
  });

  it('AK-F6-1d entfernt erst nach Bestätigung und bietet „Rückgängig“', async () => {
    const { actor, server: mock } = await open({
      'DELETE /api/shopping/items/71': json(undoUntil),
      'POST /api/shopping/items/71/restore': json(item()),
    });
    await actor.click(screen.getByRole('button', { name: 'Hafermilch entfernen' }));
    expect(mock.sent('DELETE /api/shopping/items/71')).toHaveLength(0);
    await actor.click(dialog().getByRole('button', { name: 'Entfernen' }));
    await actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    expect(mock.sent('POST /api/shopping/items/71/restore')).toHaveLength(1);
  });

  it('AK-F6-1d erklärt, wenn der Artikel schon weg ist', async () => {
    const { actor } = await open({
      'DELETE /api/shopping/items/71': fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht.'),
    });
    await actor.click(screen.getByRole('button', { name: 'Hafermilch entfernen' }));
    await actor.click(dialog().getByRole('button', { name: 'Entfernen' }));
    expect(await screen.findByText(/Die Ansicht wurde neu geladen/)).toBeInTheDocument();
  });
});

describe('Abrechnen (US-F6-2)', () => {
  const start = async (routes: Routes = {}) => {
    const view = await open(routes);
    await view.actor.click(screen.getByRole('button', { name: 'Einkauf abrechnen' }));
    return view;
  };
  const pay = async (view: Awaited<ReturnType<typeof start>>, amount: string) => {
    await view.actor.type(dialog().getByLabelText('Was hast du bezahlt? (in €)'), amount);
    await view.actor.click(dialog().getByRole('button', { name: 'Abrechnen' }));
  };

  it('AK-F6-2a sendet den Betrag in Cent und meldet die Aufteilung', async () => {
    const view = await start({ 'POST /api/shopping/checkout': json(checkout, 201) });
    await pay(view, '10');
    expect(await screen.findByText(/auf 2 aufgeteilt/)).toBeInTheDocument();
    expect(view.server.sent('POST /api/shopping/checkout')[0]?.body).toEqual({
      amountCents: 1000,
      itemIds: [72],
    });
  });

  it('AK-F6-2a lässt den Fokus nach dem Abrechnen auf „Noch zu kaufen“', async () => {
    const view = await start({ 'POST /api/shopping/checkout': json(checkout, 201) });
    view.server.routes['GET /api/shopping'] = json({ ...list, items: [item()] });
    await pay(view, '10');
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Noch zu kaufen' })).toHaveFocus(),
    );
  });

  it('AK-F6-2b lehnt einen ungültigen Betrag ab und sendet nichts', async () => {
    const view = await start();
    await pay(view, '0');
    expect(dialog().getByLabelText('Was hast du bezahlt? (in €)')).toHaveAccessibleDescription(
      /zum Beispiel 12,50/,
    );
    expect(view.server.sent('POST /api/shopping/checkout')).toHaveLength(0);
  });

  it('AK-F6-2b zeigt 409, wenn jemand schneller war, und lädt die Liste neu', async () => {
    const view = await start({
      'POST /api/shopping/checkout': fail(409, 'KORB_LEER', 'Im Korb liegt nichts mehr.'),
    });
    await pay(view, '10');
    expect(await dialog().findByRole('alert')).toHaveTextContent('Im Korb liegt nichts mehr.');
    expect(view.server.sent('GET /api/shopping').length).toBeGreaterThan(1);
  });

  const eggs = item({ id: 73, name: 'Eier', quantity: '', inCart: true });
  const changed: ShoppingList = { items: [eggs], suggestions: [] };
  const inCart = () => within(dialog().getByRole('list', { name: 'Im Korb' }));
  const conflict = fail(409, 'KORB_GEAENDERT', 'Der Korb hat sich geändert. Prüfe die Artikel.');

  it('AK-F6-2b zeigt bei geändertem Korb den neuen Inhalt und schickt nicht von selbst', async () => {
    const view = await start({ 'POST /api/shopping/checkout': conflict });
    view.server.routes['GET /api/shopping'] = json(changed);
    await pay(view, '10');
    expect(await dialog().findByRole('alert')).toHaveTextContent('Der Korb hat sich geändert.');
    expect(inCart().getByText('Eier')).toBeInTheDocument();
    expect(inCart().queryByText('Brot')).not.toBeInTheDocument();
    expect(dialog().getByLabelText('Was hast du bezahlt? (in €)')).toHaveValue('10');
    expect(view.server.sent('POST /api/shopping/checkout')).toHaveLength(1);

    view.server.routes['POST /api/shopping/checkout'] = json(checkout, 201);
    await view.actor.click(dialog().getByRole('button', { name: 'Abrechnen' }));
    expect(await screen.findByText(/auf 2 aufgeteilt/)).toBeInTheDocument();
    expect(view.server.sent('POST /api/shopping/checkout')[1]?.body).toEqual({
      amountCents: 1000,
      itemIds: [73],
    });
  });

  it('AK-F6-2b rechnet den Stand vom Öffnen ab, auch wenn die Liste dahinter neu lädt', async () => {
    const view = await start({ 'POST /api/shopping/checkout': conflict });
    view.server.routes['GET /api/shopping'] = json(changed);
    act(() => dataChanged()); // wie nach einer eigenen Aktion oder bei Rückkehr zum Fenster
    await screen.findByText('0 offen · 1 im Korb');
    expect(inCart().getByText('Brot')).toBeInTheDocument();
    await pay(view, '10');
    expect(view.server.sent('POST /api/shopping/checkout')[0]?.body).toMatchObject({
      itemIds: [72],
    });
  });

  it('AK-F6-2b behält den alten Stand, wenn der neue nicht geladen werden kann', async () => {
    const view = await start({ 'POST /api/shopping/checkout': conflict });
    view.server.routes['GET /api/shopping'] = offline;
    await pay(view, '10');
    expect(await dialog().findByRole('alert')).toHaveTextContent('Der Korb hat sich geändert.');
    expect(inCart().getByText('Brot')).toBeInTheDocument();
  });

  it('AK-F6-2b zeigt auch eine Ablehnung der Artikelliste im Dialog', async () => {
    const message = 'Schicke die Artikel im Korb mit.';
    const view = await start({
      'POST /api/shopping/checkout': fail(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe.', {
        itemIds: message,
      }),
    });
    await pay(view, '10');
    expect(await dialog().findByRole('alert')).toHaveTextContent(message);
  });

  it('AK-F6-2c macht das Abrechnen rückgängig', async () => {
    const view = await start({
      'POST /api/shopping/checkout': json(checkout, 201),
      'POST /api/shopping/checkouts/91/undo': empty(),
    });
    await pay(view, '10,00');
    await view.actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    expect(view.server.sent('POST /api/shopping/checkouts/91/undo')).toHaveLength(1);
  });
});

describe('„Mein Plan“', () => {
  const overview = {
    today: '2026-12-26',
    wgName: 'WG Kastanie',
    counts: { incomingSwaps: 0, incomingDuels: 0 },
    stats: { open: 0, overdue: 0, doneLast7Days: 0 },
    wgTaskCount: 0,
    myTasks: [],
    incomingSwaps: [],
    incomingDuels: [],
    absences: [],
    balanceCents: -1200,
    shoppingOpenCount: 8,
    shoppingItems: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name, id) => item({ id, name })),
    recentCompletions: [],
  };

  it('AK-F5-1a zeigt meinen Saldo und führt zum Ausgleich', async () => {
    mockServer({
      'GET /api/overview': json(overview),
      'GET /api/expense-stats': fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht.'),
      'GET /api/settlement': json({ balances: [], suggestions: [], payments: [], lastPaymentId: null }),
    });
    const { actor } = renderApp('/');
    expect(await screen.findByText('Du schuldest der WG Geld.')).toBeInTheDocument();
    await actor.click(screen.getByRole('link', { name: 'Wer schuldet wem?' }));
    expect(await screen.findByRole('heading', { name: 'Salden' })).toBeInTheDocument();
  });

  it('AK-F6-1c zeigt offene Artikel und die Anzahl', async () => {
    mockServer({ 'GET /api/overview': json(overview) });
    renderApp('/');
    expect(await screen.findByRole('link', { name: '8 offen' })).toHaveAttribute('href', '/einkauf');
    expect(screen.getByText('+2')).toBeInTheDocument();
  });
});
