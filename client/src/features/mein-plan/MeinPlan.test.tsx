import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TaskCompleted } from '../../api/types';
import { setRequestCounts } from '../../lib/counts';
import { dueLabel } from '../../lib/format';
import { anna, bath, ben, carla, fullWg, offer, planOverview, task, taskList, TODAY, trash } from '../../test-fixtures';
import { fail, json, mockServer, renderApp } from '../../test-utils';

const completed: TaskCompleted = {
  completion: { id: 91, taskId: bath.id, title: bath.title, person: anna, date: TODAY },
  task: { ...bath, assignee: ben, dueDate: '2027-01-02' },
  undoUntil: '2026-12-26T12:10:00.000Z',
};
const COMPLETE = 'POST /api/tasks/11/complete';
const UNDO = 'POST /api/completions/91/undo';
const check = () => screen.findByRole('button', { name: 'Bad putzen als erledigt markieren' });

describe('Mein Plan: ansehen (US-F1-2)', () => {
  it.each([
    ['2026-12-26', 'heute'],
    ['2026-12-27', 'morgen'],
    ['2026-12-25', 'seit gestern fällig'],
    ['2026-12-23', 'seit 3 Tagen fällig'],
    ['2026-12-28', 'in 2 Tagen'],
    ['2027-01-01', 'in 6 Tagen'],
    ['2027-01-02', 'Sa., 02.01.'],
  ])('AK-F1-2a beschriftet die Fälligkeit %s als „%s“', (date, label) => {
    expect(dueLabel(date, TODAY)).toBe(label);
  });

  it('AK-F1-2a gruppiert meine Aufgaben nach Fälligkeit, mit Intervall', async () => {
    mockServer({ 'GET /api/overview': json(planOverview()) });
    renderApp();
    await check();
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['Überfällig', 'Heute', 'Demnächst']);
    const row = screen.getByText('Bad putzen').closest('li')!;
    expect(row).toHaveTextContent('seit 2 Tagen fällig, Do., 24.12., wöchentlich');
  });

  it.each([
    ['eine überfällige', { open: 3, overdue: 1, doneLast7Days: 2 }, [bath, trash], 'Eine Aufgabe ist überfällig'],
    ['mehrere überfällige', { open: 3, overdue: 2, doneLast7Days: 2 }, [bath], '2 Aufgaben sind überfällig'],
    ['eine heute', { open: 1, overdue: 0, doneLast7Days: 2 }, [trash], 'Heute ist eine Aufgabe dran'],
    ['zwei heute', { open: 2, overdue: 0, doneLast7Days: 2 }, [trash, task({ id: 20, title: 'Post' })], 'Heute sind 2 Aufgaben dran'],
    ['nichts', { open: 0, overdue: 0, doneLast7Days: 2 }, [], 'Heute ist nichts fällig'],
  ])('AK-F1-2b nennt in der Überschrift %s', async (_, stats, myTasks, heading) => {
    mockServer({ 'GET /api/overview': json(planOverview({ stats, myTasks })) });
    renderApp();
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    for (const [label, value] of [['offen', stats.open], ['überfällig', stats.overdue], ['in 7 Tagen erledigt', 2]] as const) {
      expect(screen.getByText(label, { selector: 'li' })).toHaveTextContent(`${value}${label}`);
    }
  });

  it('AK-F1-2c zeigt „Alles erledigt“, wenn nur ich nichts habe', async () => {
    mockServer({ 'GET /api/overview': json(planOverview({ myTasks: [] })) });
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Alles erledigt' })).toBeInTheDocument();
  });

  it('AK-F1-2c bietet ohne Aufgaben in der WG „Erste Aufgabe anlegen“ an', async () => {
    mockServer({
      'GET /api/overview': json(planOverview({ myTasks: [], wgTaskCount: 0 })),
    });
    const { actor } = renderApp();
    expect(await screen.findByRole('heading', { name: 'Noch keine Aufgaben' })).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Erste Aufgabe anlegen' }));
    expect(screen.getByRole('dialog', { name: 'Neue Aufgabe' })).toBeInTheDocument();
  });

  it('AK-F1-2d zeigt Anfragen und die letzten erledigten Aufgaben', async () => {
    mockServer({
      'GET /api/wg': json(fullWg()),
      'GET /api/overview': json(
        planOverview({ incomingSwaps: [offer()], recentCompletions: [completed.completion] }),
      ),
    });
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Offene Anfragen' })).toBeInTheDocument();
    expect(screen.getByText(/bietet dir „Küche wischen“ an/)).toBeInTheDocument();
    const aside = screen.getByRole('complementary', { name: 'Aus der WG' });
    expect(aside).toHaveTextContent('Anna, Bad putzen');
    expect(aside).toHaveTextContent('heute');
    expect(within(aside).queryByText('Hol deine WG dazu')).not.toBeInTheDocument();
  });

  it('AK-F1-2d nennt neben „Offene Anfragen“ deren Anzahl', async () => {
    mockServer({
      'GET /api/wg': json(fullWg()),
      'GET /api/overview': json(planOverview({ incomingSwaps: [offer(), offer({ id: 33 })] })),
    });
    renderApp();
    const heading = await screen.findByRole('heading', { name: 'Offene Anfragen' });
    expect(heading.nextElementSibling).toHaveTextContent(/^2$/);
  });

  it('AK-F1-2d der Kopf zeigt alle Mitglieder und dimmt Abwesende', async () => {
    mockServer({ 'GET /api/wg': json(fullWg([ben.id])), 'GET /api/overview': json(planOverview()) });
    renderApp();
    await check();
    const people = await vi.waitFor(() => {
      const found = [...document.querySelectorAll('.wg-hero__people > .wg-avatar')];
      expect(found).toHaveLength(3);
      return found;
    });
    expect(people.map((person) => person.textContent)).toEqual(['A', 'B', 'C']);
    expect(people.map((person) => person.classList.contains('is-away'))).toEqual([false, true, false]);
  });

  it('AK-F1-2d der Zähler in der Navigation heißt vorgelesen „2 offene Anfragen“', async () => {
    mockServer({
      'GET /api/wg': json(fullWg()),
      'GET /api/overview': json(planOverview({ counts: { incomingSwaps: 2, incomingDuels: 0 } })),
    });
    renderApp();
    const link = await vi.waitFor(() =>
      within(screen.getByRole('navigation', { name: 'Hauptnavigation' })).getByRole('link', {
        name: /^Mein Plan\s*2\s*offene Anfragen$/,
      }),
    );
    expect(link.querySelector('.wg-badge')).toHaveTextContent(/^2 offene Anfragen$/);
    setRequestCounts();
  });

  it('AK-A-4a lädt nur Alleinwohnende mit dem Einladungscode ein', async () => {
    mockServer();
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Hol deine WG dazu' })).toBeInTheDocument();
  });

  it('AK-M-1d sagt, wenn die WG nicht geladen werden konnte, und lädt neu', async () => {
    const server = mockServer({ 'GET /api/wg': fail(500, 'INTERNER_FEHLER', 'WG fehlt gerade.') });
    const { actor } = renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent('WG fehlt gerade.');
    server.routes['GET /api/wg'] = json(fullWg());
    await actor.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    await screen.findByRole('heading', { name: 'Heute ist nichts fällig' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Mein Plan: abhaken (US-F1-3)', () => {
  const server = (extra = {}) =>
    mockServer({
      'GET /api/overview': json(planOverview()),
      [COMPLETE]: json(completed),
      ...extra,
    });

  it('AK-F1-3a hakt ab, nennt die nächste Person und lädt neu', async () => {
    const api = server();
    const { actor } = renderApp();
    await actor.click(await check());
    expect(await screen.findByText('Erledigt! Nächste Runde: Ben am Sa., 02.01.')).toBeInTheDocument();
    expect(api.sent(COMPLETE)[0]?.body).toEqual({ dueDate: '2026-12-24' });
    expect(api.sent(COMPLETE)[0]?.headers['X-WG-Client']).toBeTruthy();
    await vi.waitFor(() => expect(api.sent('GET /api/overview')).toHaveLength(2));
  });

  it('AK-F1-3a sagt „wieder du“, wenn ich dran bleibe', async () => {
    server({ [COMPLETE]: json({ ...completed, task: { ...completed.task, assignee: anna } }) });
    const { actor } = renderApp();
    await actor.click(await check());
    expect(await screen.findByText(/Nächste Runde: wieder du am/)).toBeInTheDocument();
  });

  it('AK-F1-3b nennt die Person, die der Server wählt (Abwesende übersprungen, R1)', async () => {
    const carlaIsNext = { ...completed, task: { ...completed.task, assignee: carla } };
    server({ [COMPLETE]: json(carlaIsNext) });
    const { actor } = renderApp();
    await actor.click(await check());
    expect(await screen.findByText(/Nächste Runde: Carla am/)).toBeInTheDocument();
  });

  it('AK-F1-3d rotiert beim Doppeltipp nur einmal', async () => {
    let answer: (response: Response) => void = () => {};
    const api = server({ [COMPLETE]: () => new Promise<Response>((resolve) => (answer = resolve)) });
    const { actor } = renderApp();
    const button = await check();
    await actor.dblClick(button);
    expect(button).toBeDisabled();
    expect(api.sent(COMPLETE)).toHaveLength(1);
    answer(Response.json(completed));
    await screen.findByText(/Erledigt!/);
  });

  it('AK-F1-3d erklärt bei 409 „inzwischen geändert“ und lädt neu', async () => {
    const api = server({
      [COMPLETE]: fail(409, 'AUFGABE_VERAENDERT', 'Die Aufgabe wurde inzwischen geändert.'),
    });
    const { actor } = renderApp();
    await actor.click(await check());
    expect(
      await screen.findByText('Die Aufgabe wurde inzwischen geändert. Die Ansicht wurde neu geladen.'),
    ).toBeInTheDocument();
    await vi.waitFor(() => expect(api.sent('GET /api/overview')).toHaveLength(2));
  });

  it('AK-F1-3e macht das Abhaken mit „Rückgängig“ zurück und lädt neu', async () => {
    const api = server({ [UNDO]: json(bath) });
    const { actor } = renderApp();
    await actor.click(await check());
    await actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    await vi.waitFor(() => expect(api.sent(UNDO)).toHaveLength(1));
    await vi.waitFor(() => expect(api.sent('GET /api/overview')).toHaveLength(3));
  });

  it('AK-F1-3e meldet, wenn „Rückgängig“ nicht mehr geht', async () => {
    server({ [UNDO]: fail(409, 'RUECKGAENGIG_NICHT_MOEGLICH', 'Das lässt sich nicht mehr zurücknehmen.') });
    const { actor } = renderApp();
    await actor.click(await check());
    await actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    expect(await screen.findByText('Das lässt sich nicht mehr zurücknehmen.')).toBeInTheDocument();
  });

  it('AK-F1-3e hält „Rückgängig“ auch über einem offenen Dialog bedienbar', async () => {
    const api = server({ [UNDO]: json(bath), 'GET /api/tasks': json(taskList()) });
    const { actor } = renderApp();
    await actor.click(await check());
    await screen.findByRole('button', { name: 'Rückgängig' });
    await actor.click(screen.getByRole('button', { name: 'Müll rausbringen tauschen' }));
    const dialog = screen.getByRole('dialog', { name: 'Tausch anbieten' });
    await actor.click(within(dialog).getByRole('button', { name: 'Rückgängig' }));
    await vi.waitFor(() => expect(api.sent(UNDO)).toHaveLength(1));
  });

  it('AK-F1-3f braucht vom Start einen Tap, auch mit der Tastatur', async () => {
    const api = server();
    const { actor } = renderApp();
    (await check()).focus();
    await actor.keyboard('{Enter}');
    await vi.waitFor(() => expect(api.sent(COMPLETE)).toHaveLength(1));
  });
});
