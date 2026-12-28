import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Expense, ExpensePage, ExpenseStats, Settlement } from '../../api/types';
import { anna, ben, carla, fullWg } from '../../test-fixtures';
import { empty, fail, json, mockServer, renderApp, type Routes } from '../../test-utils';

const former = { id: 9, name: 'Ehemaliges Mitglied', color: '#2468b3', former: true };

const expense = (values: Partial<Expense> = {}): Expense => ({
  id: 51,
  title: 'Wocheneinkauf',
  category: 'groceries',
  date: '2026-12-20',
  amountCents: 1000,
  payer: anna,
  shares: [
    { person: anna, amountCents: 334 },
    { person: ben, amountCents: 333 },
    { person: carla, amountCents: 333 },
  ],
  myShareCents: 334,
  ...values,
});

const pizza = expense({
  id: 52,
  title: 'Pizza-Abend',
  category: 'leisure',
  payer: ben,
  shares: [{ person: ben, amountCents: 1000 }],
  myShareCents: null,
});

const page: ExpensePage = {
  months: [{ month: '2026-12', totalCents: 2000, expenses: [expense(), pizza] }],
  olderMonths: 3,
  nextBefore: '2026-11',
};

const stats = (values: Partial<ExpenseStats> = {}): ExpenseStats => ({
  month: '2026-12',
  totalCents: 242000,
  myShareCents: 80667,
  totalWithoutRentCents: 2000,
  byCategory: [
    { category: 'rent', totalCents: 240000 },
    { category: 'groceries', totalCents: 2000 },
  ],
  byPayer: [
    { person: carla, totalCents: 240000 },
    { person: anna, totalCents: 2000 },
  ],
  history: ['07', '08', '09', '10', '11', '12'].map((month) => ({
    month: `2026-${month}`,
    totalWithoutRentCents: month === '12' ? 2000 : month === '11' ? 123456 : 0,
  })),
  ...values,
});

const settlement: Settlement = {
  balances: [
    { person: anna, balanceCents: 500 },
    { person: ben, balanceCents: -333 },
    { person: carla, balanceCents: 0 },
    { person: former, balanceCents: -167 },
  ],
  suggestions: [
    { from: ben, to: anna, amountCents: 333, canPay: true },
    { from: former, to: anna, amountCents: 167, canPay: false },
  ],
  payments: [{ id: 61, from: carla, to: anna, amountCents: 1200, date: '2026-12-26' }],
  lastPaymentId: 61,
};

const text = (element: HTMLElement) => element.textContent!.replace(/\s/g, ' ');
const dialog = () => within(screen.getByRole('dialog'));

function server(routes: Routes = {}) {
  return mockServer({
    'GET /api/wg': json(fullWg()),
    'GET /api/expenses': json(page),
    'GET /api/expense-stats': json(stats()),
    'GET /api/settlement': json(settlement),
    ...routes,
  });
}

async function open(routes: Routes = {}, path = '/kosten') {
  const mock = server(routes);
  const view = renderApp(path);
  await screen.findByRole('heading', { level: 1, name: 'Kosten' });
  return { server: mock, ...view };
}

const row = (title: string) => screen.findByRole('button', { name: new RegExp(title) });

async function createDialog(routes: Routes = {}) {
  const view = await open(routes);
  await row('Wocheneinkauf');
  await view.actor.click(screen.getByRole('button', { name: 'Neue Ausgabe' }));
  await screen.findByLabelText('Betrag in €');
  return view;
}

async function editDialog(routes: Routes = {}, title = 'Wocheneinkauf') {
  const view = await open(routes);
  await view.actor.click(await row(title));
  await screen.findByLabelText('Betrag in €');
  return view;
}

describe('Liste (US-F4-3)', () => {
  it('AK-F4-3a zeigt je Monat die Summe und je Eintrag Zahler, Beteiligte und Anteil', async () => {
    await open();
    expect(text(await row('Wocheneinkauf'))).toContain('So., 20.12., Lebensmittel, von dir, für alle');
    expect(text(await row('Wocheneinkauf'))).toContain('10,00 €dein Teil 3,34 €');
    expect(text(await row('Pizza'))).toContain('von Ben, für Ben10,00 €ohne dich');
    const month = screen.getByRole('heading', { name: 'Dezember 2026' }).parentElement!;
    expect(text(month)).toContain('20,00 €');
    expect(text(screen.getByRole('main'))).toContain('Dezember bisher 2.420,00 € ausgegeben');
  });

  it('AK-F4-3a die Ausgabenzeile nennt Datum und Kategorie für Screenreader', async () => {
    await open();
    const button = await row('Wocheneinkauf');
    // Der große Tag am Rand ist Zierde; vorgelesen wird das volle Datum.
    expect(button).toHaveAccessibleName(/^Wocheneinkauf\s*So\., 20\.12\.,\s*Lebensmittel, von dir/);
    expect(button.querySelector('.wg-day-mark')).toHaveAttribute('aria-hidden', 'true');
    expect(button.querySelector('.wg-day-mark')).toHaveTextContent(/^20So\.$/);
  });

  it('AK-F4-3a filtert nach Kategorie', async () => {
    const { actor } = await open({
      'GET /api/expenses?category=leisure': json({
        months: [{ month: '2026-12', totalCents: 1000, expenses: [pizza] }],
        olderMonths: 0,
        nextBefore: null,
      }),
    });
    await row('Wocheneinkauf');
    await actor.click(screen.getByRole('button', { name: 'Freizeit' }));
    expect(await row('Pizza')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Freizeit' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Wocheneinkauf/ })).not.toBeInTheDocument();
  });

  it('AK-F4-3a „Ältere Monate anzeigen“ lädt alle Seiten', async () => {
    const older = (month: string, id: number, nextBefore: string | null): ExpensePage => ({
      months: [
        { month, totalCents: 1000, expenses: [expense({ id, title: `Alt ${month}` })] },
      ],
      olderMonths: 0,
      nextBefore,
    });
    const { actor } = await open({
      'GET /api/expenses?months=24&before=2026-11': json(older('2026-10', 1, '2026-10')),
      'GET /api/expenses?months=24&before=2026-10': json(older('2025-01', 2, null)),
    });
    await actor.click(await screen.findByRole('button', { name: 'Ältere Monate anzeigen (3)' }));
    expect(await row('Alt 2025-01')).toBeInTheDocument();
    expect(await row('Alt 2026-10')).toBeInTheDocument();
    expect(await row('Wocheneinkauf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ältere Monate/ })).not.toBeInTheDocument();
  });

  it('„Ältere Monate“ lässt den Fokus auf der Monatsüberschrift davor', async () => {
    const { actor } = await open({
      'GET /api/expenses?months=24&before=2026-11': json({
        months: [{ month: '2026-10', totalCents: 1000, expenses: [expense({ id: 1 })] }],
        olderMonths: 0,
        nextBefore: null,
      }),
    });
    await actor.click(await screen.findByRole('button', { name: 'Ältere Monate anzeigen (3)' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Dezember 2026' })).toHaveFocus(),
    );
  });

  it('AK-F4-3d zeigt ohne Ausgaben einen Leerzustand mit „Ausgabe erfassen“', async () => {
    const { actor } = await open({
      'GET /api/expenses': json({ months: [], olderMonths: 0, nextBefore: null }),
    });
    await actor.click(await screen.findByRole('button', { name: 'Ausgabe erfassen' }));
    expect(screen.getByRole('dialog', { name: 'Neue Ausgabe' })).toBeInTheDocument();
  });
});

describe('Übersicht (US-F4-3)', () => {
  const overview = async (routes: Routes = {}) => {
    const view = await open(routes);
    await view.actor.click(screen.getByRole('button', { name: 'Übersicht' }));
    await screen.findByRole('heading', { name: 'Letzte 6 Monate ohne Miete' });
    return view;
  };

  it('AK-F4-3b zeigt Gesamt, Anteil, ohne Miete, Kategorien und Zahler', async () => {
    await overview();
    const main = text(screen.getByRole('main'));
    expect(main).toContain('2.420,00 €gesamt im Dezember');
    expect(main).toContain('806,67 €dein Anteil');
    expect(main).toContain('20,00 €ohne Miete');
    expect(main).toContain('Miete2.400,00 €');
    expect(main).toContain('CCarla2.400,00 €');
  });

  it('AK-F4-3b bietet die letzten 6 Monate zur Wahl', async () => {
    const { actor, server: mock } = await overview({
      'GET /api/expense-stats?month=2026-11': json(stats({ month: '2026-11' })),
    });
    const chips = within(screen.getByRole('group', { name: 'Monat' })).getAllByRole('button');
    expect(chips).toHaveLength(6);
    expect(chips[5]).toHaveAttribute('aria-pressed', 'true');
    await actor.click(screen.getByRole('button', { name: 'Nov. 26' }));
    expect(await screen.findByText('gesamt im November')).toBeInTheDocument();
    expect(mock.sent('GET /api/expense-stats?month=2026-11')).toHaveLength(1);
  });

  it('#63 rollt die Auswahlzeile zum gewählten Monat, ohne die Seite zu verschieben', async () => {
    // jsdom rechnet kein Layout: Die Zeile ist 300 px breit, der gewählte Monat endet bei 420 px.
    const box = (left: number, right: number) => ({ left, right }) as DOMRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.getAttribute('aria-pressed') === 'true' ? box(360, 420) : box(0, 300);
    });
    const scrollPage = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    await overview();
    expect(screen.getByRole('group', { name: 'Monat' }).scrollLeft).toBe(120);
    expect(scrollPage).not.toHaveBeenCalled();
  });

  it('AK-F4-3c Säulen nennen den Betrag; der Name beginnt mit dem sichtbaren Text', async () => {
    await overview();
    const group = screen.getByRole('group', { name: 'Monat wählen, Summen ohne Miete' });
    const column = within(group).getAllByRole('button')[4]!;
    expect(column.getAttribute('aria-label')!.replace(/\s/g, ' ')).toBe(
      '1,2 Tsd. Nov. – November 2026: 1.234,56 €',
    );
    expect(column).toHaveTextContent('1,2 Tsd. Nov.');
  });

  it('AK-F4-3d erklärt einen Monat ohne Ausgaben', async () => {
    await overview({
      'GET /api/expense-stats': json(
        stats({ totalCents: 0, byCategory: [], byPayer: [], totalWithoutRentCents: 0 }),
      ),
    });
    expect(screen.getByRole('button', { name: 'Ausgabe erfassen' })).toBeInTheDocument();
  });
});

describe('Erfassen und bearbeiten (US-F4-1)', () => {
  it('AK-F4-1a sendet Cent, Kategorie, Datum, Zahler und Beteiligte', async () => {
    const { actor, server: mock } = await createDialog({
      'POST /api/expenses': json(expense({ amountCents: 123456, title: 'Sofa' }), 201),
    });
    const amount = dialog().getByLabelText('Betrag in €');
    expect(amount).toHaveAttribute('inputmode', 'decimal');
    await actor.type(amount, '1.234,56');
    await actor.type(dialog().getByLabelText('Wofür?'), ' Sofa ');
    await actor.click(dialog().getByRole('radio', { name: 'Haushalt' }));
    await actor.clear(dialog().getByLabelText('Datum'));
    await actor.type(dialog().getByLabelText('Datum'), '2026-12-24');
    await actor.click(dialog().getByRole('checkbox', { name: 'Carla' }));
    await actor.click(dialog().getByRole('button', { name: 'Ausgabe speichern' }));
    expect(await screen.findByText(/für „Sofa“ erfasst/)).toBeInTheDocument();
    expect(mock.sent('POST /api/expenses')[0]?.body).toEqual({
      amountCents: 123456,
      category: 'household',
      date: '2026-12-24',
      payerId: 1,
      participantIds: [1, 2],
      title: 'Sofa',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('AK-F4-1b meldet falsche Beträge am Feld und sendet nichts', async () => {
    const { actor, server: mock } = await createDialog();
    await actor.type(dialog().getByLabelText('Betrag in €'), '12,345');
    await actor.click(dialog().getByRole('button', { name: 'Ausgabe speichern' }));
    const amount = dialog().getByLabelText('Betrag in €');
    expect(amount).toHaveAccessibleDescription(
      'Höchstens 2 Stellen nach dem Komma, zum Beispiel 12,50.',
    );
    expect(amount).toHaveFocus();
    expect(mock.sent('POST /api/expenses')).toHaveLength(0);
  });

  it('AK-F4-1c verlangt eine beteiligte Person und lässt den Zweck weg, wenn er leer ist', async () => {
    const { actor, server: mock } = await createDialog({
      'POST /api/expenses': json(expense(), 201),
    });
    await actor.type(dialog().getByLabelText('Betrag in €'), '10');
    for (const name of ['Ich', 'Ben', 'Carla']) {
      await actor.click(dialog().getByRole('checkbox', { name }));
    }
    await actor.click(dialog().getByRole('button', { name: 'Ausgabe speichern' }));
    expect(dialog().getByRole('group', { name: 'Aufgeteilt auf' })).toHaveAccessibleDescription(
      'Wähle mindestens eine Person aus.',
    );
    await actor.click(dialog().getByRole('checkbox', { name: 'Ben' }));
    await actor.click(dialog().getByRole('button', { name: 'Ausgabe speichern' }));
    await screen.findByText(/erfasst/);
    expect(mock.sent('POST /api/expenses')[0]?.body).not.toHaveProperty('title');
  });

  it('AK-F4-1c zeigt Feldfehler des Servers am Feld', async () => {
    const { actor } = await createDialog({
      'POST /api/expenses': fail(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe die Eingaben.', {
        payerId: 'Wähle, wer bezahlt hat.',
      }),
    });
    await actor.type(dialog().getByLabelText('Betrag in €'), '10');
    await actor.click(dialog().getByRole('button', { name: 'Ausgabe speichern' }));
    expect(await screen.findByText('Wähle, wer bezahlt hat.')).toBeInTheDocument();
  });

  it('wählt beim nächsten Mal den letzten Zahler vor', async () => {
    const { actor, server: mock } = await createDialog({
      'POST /api/expenses': json(expense({ payer: ben }), 201),
    });
    expect(dialog().getByLabelText('Bezahlt von')).toHaveValue('1');
    await actor.type(dialog().getByLabelText('Betrag in €'), '10');
    await actor.selectOptions(dialog().getByLabelText('Bezahlt von'), 'Ben');
    await actor.click(dialog().getByRole('button', { name: 'Ausgabe speichern' }));
    await screen.findByText(/erfasst/);
    await actor.click(screen.getByRole('button', { name: 'Neue Ausgabe' }));
    expect(dialog().getByLabelText('Bezahlt von')).toHaveValue('2');
    expect(mock.sent('POST /api/expenses')[0]?.body).toMatchObject({ payerId: 2 });
  });

  it('AK-F4-1c wechselt die Beteiligten nicht still, wenn jemand auszieht', async () => {
    const { actor, server: mock } = await createDialog();
    const full = fullWg();
    mock.routes['GET /api/wg'] = json({ ...full, members: full.members.slice(0, 2) });
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-01-01'));
    fireEvent.focus(window);
    const carlaBox = await dialog().findByRole('checkbox', {
      name: 'Carla (nicht mehr verfügbar)',
    });
    expect(carlaBox).toBeChecked();
    await actor.type(dialog().getByLabelText('Betrag in €'), '10');
    await actor.click(dialog().getByRole('button', { name: 'Ausgabe speichern' }));
    expect(dialog().getByRole('group', { name: 'Aufgeteilt auf' })).toHaveAccessibleDescription(
      /nicht mehr verfügbar/,
    );
    expect(mock.sent('POST /api/expenses')).toHaveLength(0);
  });

  it('AK-F4-1c ohne eigenen Zweck folgt der Titel beim Bearbeiten der neuen Kategorie', async () => {
    const plain = expense({ title: 'Lebensmittel' });
    const { actor, server: mock } = await editDialog(
      {
        'GET /api/expenses': json({ ...page, months: [{ ...page.months[0]!, expenses: [plain] }] }),
        'PUT /api/expenses/51': json(plain),
      },
      'Lebensmittel.*von dir',
    );
    expect(dialog().getByLabelText('Wofür?')).toHaveValue('');
    await actor.click(dialog().getByRole('radio', { name: 'Haushalt' }));
    await actor.click(dialog().getByRole('button', { name: 'Speichern' }));
    await screen.findByText('Ausgabe gespeichert.');
    expect(mock.sent('PUT /api/expenses/51')[0]?.body).toMatchObject({ category: 'household' });
    expect(mock.sent('PUT /api/expenses/51')[0]?.body).not.toHaveProperty('title');
  });

  it('AK-F4-1d zeigt die Anteile je Person', async () => {
    await editDialog();
    const shares = dialog().getByRole('list', { name: 'Gespeicherte Anteile' });
    expect(within(shares).getAllByRole('listitem').map(text)).toEqual([
      'ADu3,34 €',
      'BBen3,33 €',
      'CCarla3,33 €',
    ]);
  });

  const old = expense({
    payer: former,
    shares: [
      { person: anna, amountCents: 500 },
      { person: former, amountCents: 500 },
    ],
  });
  const oldPage = {
    'GET /api/expenses': json({
      months: [{ month: '2026-12', totalCents: 1000, expenses: [old] }],
      olderMonths: 0,
      nextBefore: null,
    }),
  };

  it('AK-F4-1e bearbeitet; Ehemalige dürfen Zahler und beteiligt bleiben', async () => {
    const { actor, server: mock } = await editDialog({
      ...oldPage,
      'PUT /api/expenses/51': json(old),
    });
    expect(dialog().getByLabelText('Betrag in €')).toHaveValue('10,00');
    expect(dialog().getByRole('checkbox', { name: 'Ehemaliges Mitglied' })).toBeChecked();
    expect(dialog().getByRole('checkbox', { name: 'Ben' })).not.toBeChecked();
    await actor.clear(dialog().getByLabelText('Betrag in €'));
    await actor.type(dialog().getByLabelText('Betrag in €'), '12.50');
    await actor.click(dialog().getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText('Ausgabe gespeichert.')).toBeInTheDocument();
    expect(mock.sent('PUT /api/expenses/51')[0]?.body).toMatchObject({
      amountCents: 1250,
      payerId: 9,
      participantIds: [1, 9],
      title: 'Wocheneinkauf',
    });
  });

  it('AK-F4-1e erklärt, wenn die Ausgabe inzwischen gelöscht wurde', async () => {
    const { actor } = await editDialog({
      'PUT /api/expenses/51': fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht.'),
    });
    await actor.click(dialog().getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText(/gibt es nicht mehr/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Löschen (US-F4-2)', () => {
  const confirm = async (routes: Routes) => {
    const view = await editDialog(routes);
    await view.actor.click(dialog().getByRole('button', { name: 'Ausgabe löschen' }));
    return view;
  };

  it('AK-F4-2a fragt nach; „Abbrechen“ löscht nichts', async () => {
    const { actor, server: mock } = await confirm({});
    expect(screen.getByRole('dialog', { name: 'Ausgabe löschen?' })).toBeInTheDocument();
    expect(dialog().getByRole('button', { name: 'Abbrechen' })).toHaveFocus();
    await actor.click(dialog().getByRole('button', { name: 'Abbrechen' }));
    expect(mock.sent('DELETE /api/expenses/51')).toHaveLength(0);
  });

  it('AK-F4-2b löscht und macht mit „Rückgängig“ rückgängig', async () => {
    const { actor, server: mock } = await confirm({
      'DELETE /api/expenses/51': json({ undoUntil: '2026-12-26T12:10:00.000Z' }),
      'POST /api/expenses/51/restore': json(expense()),
    });
    await actor.click(dialog().getByRole('button', { name: 'Löschen' }));
    await actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    expect(mock.sent('POST /api/expenses/51/restore')).toHaveLength(1);
  });

  it('AK-F4-2b lässt den Fokus nach dem Löschen auf der Monatsüberschrift', async () => {
    const { actor, server: mock } = await confirm({
      'DELETE /api/expenses/51': json({ undoUntil: '2026-12-26T12:10:00.000Z' }),
    });
    mock.routes['GET /api/expenses'] = json({
      ...page,
      months: [{ ...page.months[0]!, expenses: [pizza] }],
    });
    await actor.click(dialog().getByRole('button', { name: 'Löschen' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Dezember 2026' })).toHaveFocus(),
    );
  });

  it('AK-F4-2a schließt, wenn die Ausgabe schon gelöscht ist', async () => {
    const { actor } = await confirm({
      'DELETE /api/expenses/51': fail(404, 'NICHT_GEFUNDEN', 'Diese Ausgabe gibt es nicht.'),
    });
    await actor.click(dialog().getByRole('button', { name: 'Löschen' }));
    expect(await screen.findByText(/Die Ansicht wurde neu geladen/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Ausgleich (F5)', () => {
  const paid = {
    'POST /api/settlement/payments': json(
      { payment: settlement.payments[0]!, undoUntil: '2026-12-26T12:10:00.000Z' },
      201,
    ),
    'POST /api/settlement/payments/61/undo': empty(),
  };
  const settle = async (routes: Routes = {}) => {
    const view = await open(routes, '/kosten?ansicht=ausgleich');
    await screen.findByRole('heading', { name: 'Salden' });
    return view;
  };
  const payButton = () => screen.getByRole('button', { name: /^Bezahlt: Ben an Du/ });

  it('AK-F5-1a zeigt je Person „bekommt“, „schuldet“ oder „ausgeglichen“', async () => {
    await settle();
    const main = text(screen.getByRole('main'));
    expect(main).toContain('Dubekommst 5,00 €');
    expect(main).toContain('Benschuldet 3,33 €');
    expect(main).toContain('Carlaausgeglichen');
  });

  it('AK-F5-1b führt Ehemalige mit Saldo auf', async () => {
    await settle();
    expect(text(screen.getByRole('main'))).toContain('Ehemaliges Mitgliedschuldet 1,67 €');
  });

  it('AK-F5-2a zeigt die Vorschläge, ohne Salden „Alles ausgeglichen“', async () => {
    await settle();
    expect(screen.getByText(/2 Überweisungen reichen/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Bezahlt/ })).toHaveLength(2);
    // Vorschläge stehen als Satz, für mich in der zweiten Person.
    expect(text(screen.getByRole('main'))).toContain('BBen zahlt Adir');
  });

  it('AK-F5-2a meldet „Alles ausgeglichen“', async () => {
    await settle({
      'GET /api/settlement': json({ balances: [], suggestions: [], payments: [], lastPaymentId: null }),
    });
    expect(screen.getByRole('heading', { name: 'Alles ausgeglichen' })).toBeInTheDocument();
    expect(screen.getByText('Noch keine Zahlungen eingetragen.')).toBeInTheDocument();
  });

  it('AK-F5-2b trägt „Bezahlt“ mit den Werten des Vorschlags ein', async () => {
    const { actor, server: mock } = await settle(paid);
    await actor.click(payButton());
    expect(await screen.findByText(/als bezahlt eingetragen/)).toBeInTheDocument();
    expect(mock.sent('POST /api/settlement/payments')[0]?.body).toEqual({
      fromUserId: 2,
      toUserId: 1,
      amountCents: 333,
      lastPaymentId: 61,
    });
    expect(mock.sent('GET /api/settlement').length).toBeGreaterThan(1);
  });

  it('AK-F5-2c schickt nach dem Neuladen den neuen Stand mit', async () => {
    const { actor, server: mock } = await settle(paid);
    mock.routes['GET /api/settlement'] = json({ ...settlement, lastPaymentId: 62 });
    await actor.click(payButton());
    await waitFor(() => expect(mock.sent('GET /api/settlement').length).toBeGreaterThan(1));
    await actor.click(payButton());
    await waitFor(() => expect(mock.sent('POST /api/settlement/payments')).toHaveLength(2));
    expect(mock.sent('POST /api/settlement/payments')[1]?.body).toMatchObject({
      lastPaymentId: 62,
    });
  });

  it('AK-F5-2b lässt den Fokus nach „Bezahlt“ auf „Wer schuldet wem?“', async () => {
    const { actor, server: mock } = await settle(paid);
    mock.routes['GET /api/settlement'] = json({ ...settlement, suggestions: [] });
    await actor.click(payButton());
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Wer schuldet wem?' })).toHaveFocus(),
    );
  });

  it('AK-F5-2b sperrt den Knopf für Unbeteiligte und erklärt warum', async () => {
    await settle();
    const button = screen.getByRole('button', { name: /^Bezahlt: Ehemaliges Mitglied/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(/nur die Beteiligten oder Admins/);
  });

  it('AK-F5-2c erklärt einen veralteten Vorschlag und lädt neu', async () => {
    const { actor, server: mock } = await settle({
      'POST /api/settlement/payments': fail(409, 'VORSCHLAG_VERALTET', 'Der Vorschlag gilt nicht mehr.'),
    });
    await actor.click(payButton());
    expect(
      await screen.findByText('Der Vorschlag gilt nicht mehr. Die Ansicht wurde neu geladen.'),
    ).toBeInTheDocument();
    expect(mock.sent('GET /api/settlement').length).toBeGreaterThan(1);
  });

  it('AK-F5-2d macht „Bezahlt“ rückgängig', async () => {
    const { actor, server: mock } = await settle(paid);
    await actor.click(payButton());
    await actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    expect(mock.sent('POST /api/settlement/payments/61/undo')).toHaveLength(1);
  });

  it('AK-F5-2e zeigt die letzten Zahlungen mit Datum', async () => {
    await settle();
    const card = screen.getByRole('heading', { name: 'Bisherige Ausgleiche' }).parentElement!;
    expect(text(card)).toContain('Carla an DuSa., 26.12.12,00 €');
  });
});
