import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SwapList } from '../../api/types';
import { setRequestCounts } from '../../lib/counts';
import { anna, ben, carla, fullWg, kitchen, offer, planOverview, swapList, taskList, trash, windows } from '../../test-fixtures';
import { fail, json, mockServer, renderApp, wg, type Routes } from '../../test-utils';

const lists: SwapList = swapList({
  incoming: [offer({ counterTask: { id: trash.id, title: trash.title, dueDate: trash.dueDate } })],
  outgoing: [offer({ id: 32, from: anna, to: carla, task: { id: 13, title: 'Pflanzen gießen', dueDate: '2027-01-05' } })],
  history: [offer({ id: 29, status: 'declined', resolvedAt: '2026-12-24T09:00:00.000Z' })],
});
const nav = () => screen.getByRole('navigation', { name: 'Hauptnavigation' });

async function open(routes: Routes = {}, path = '/tausch') {
  setRequestCounts();
  const server = mockServer({
    'GET /api/wg': json(fullWg()),
    'GET /api/tasks': json(taskList()),
    'GET /api/swaps': json(lists),
    'GET /api/overview': json(planOverview({ counts: { incomingSwaps: 1, incomingDuels: 0 } })),
    ...routes,
  });
  const view = renderApp(path);
  await screen.findByRole('heading', { name: 'Für dich' });
  return { server, ...view };
}

async function offerDialog(routes: Routes = {}) {
  const view = await open(routes);
  await view.actor.click(screen.getByRole('button', { name: 'Tausch anbieten' }));
  await screen.findByRole('button', { name: 'Angebot senden' });
  return { ...view, dialog: within(screen.getByRole('dialog')) };
}

describe('Tausch anbieten (US-F2-1)', () => {
  it('#57 setzt den Fokus nach dem Laden auf „Deine Aufgabe“', async () => {
    const { dialog } = await offerDialog();
    await vi.waitFor(() => expect(dialog.getByLabelText('Deine Aufgabe')).toHaveFocus());
  });

  it('AK-F2-1a bietet ohne Gegenaufgabe an', async () => {
    const { actor, server, dialog } = await offerDialog({ 'POST /api/swaps': json(offer(), 201) });
    await actor.selectOptions(dialog.getByLabelText('Deine Aufgabe'), 'Müll rausbringen · heute');
    await actor.click(dialog.getByRole('button', { name: 'Angebot senden' }));
    expect(await screen.findByText('Angebot an Ben geschickt.')).toBeInTheDocument();
    expect(server.sent('POST /api/swaps')[0]?.body).toEqual({ taskId: 12, toUserId: 2 });
  });

  it('AK-F2-1a bietet gegen eine offene Aufgabe der anderen Person an', async () => {
    const { actor, server, dialog } = await offerDialog({ 'POST /api/swaps': json(offer(), 201) });
    await actor.selectOptions(dialog.getByLabelText('Im Gegenzug'), `${kitchen.title} · morgen`);
    await actor.click(dialog.getByRole('button', { name: 'Angebot senden' }));
    await screen.findByText('Angebot an Ben geschickt.');
    expect(server.sent('POST /api/swaps')[0]?.body).toEqual({ taskId: 11, toUserId: 2, counterTaskId: 14 });
  });

  it('AK-F2-1b bietet nur eigene aktive Aufgaben und Aufgaben der gewählten Person an, nicht mich selbst', async () => {
    const { actor, dialog } = await offerDialog();
    const options = (label: string) =>
      within(dialog.getByLabelText(label)).getAllByRole('option').map((o) => o.textContent);
    expect(options('Deine Aufgabe')).toHaveLength(3);
    expect(options('An wen?')).toEqual(['Ben', 'Carla']);
    await actor.selectOptions(dialog.getByLabelText('An wen?'), 'Carla');
    // Carlas einzige Aufgabe ist pausiert.
    expect(options('Im Gegenzug')).toEqual(['Nichts, einfach abgeben']);
    expect(windows.paused).toBe(true);
  });

  it('AK-F2-1b zeigt 409 im Dialog und lädt neu', async () => {
    const { actor, server, dialog } = await offerDialog({
      'POST /api/swaps': fail(409, 'NICHT_DEINE_AUFGABE', 'Diese Aufgabe gehört dir nicht mehr.'),
    });
    await actor.click(dialog.getByRole('button', { name: 'Angebot senden' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Diese Aufgabe gehört dir nicht mehr.');
    await vi.waitFor(() => expect(server.sent('GET /api/swaps').length).toBeGreaterThan(1));
  });

  it('AK-F2-1c weist auf Abwesende hin und zeigt die Meldung, wer weg ist', async () => {
    const { actor, dialog } = await offerDialog({
      'GET /api/wg': json(fullWg([ben.id])),
      'POST /api/swaps': fail(409, 'PERSON_ABWESEND', 'Ben ist gerade weg.'),
    });
    expect(dialog.getByRole('option', { name: 'Ben (gerade weg)' })).toBeInTheDocument();
    expect(dialog.getByLabelText('An wen?')).toHaveAccessibleDescription(/Ben ist gerade weg/);
    await actor.click(dialog.getByRole('button', { name: 'Angebot senden' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Ben ist gerade weg.');
  });

  it.each([
    ['ohne Mitbewohner', { 'GET /api/wg': json(wg) }, /Lade zuerst Mitbewohner ein/],
    ['ohne eigene Aufgabe', { 'GET /api/tasks': json(taskList([kitchen])) }, /keine offenen Aufgaben zum Tauschen/],
  ])('AK-F2-1d erklärt %s, was zu tun ist', async (_, routes, text) => {
    const { actor } = await open(routes);
    await actor.click(screen.getByRole('button', { name: 'Tausch anbieten' }));
    expect(await within(screen.getByRole('dialog')).findByText(text)).toBeInTheDocument();
  });

  it('AK-F2-1a ist aus „Mein Plan“ mit der gewählten Aufgabe erreichbar', async () => {
    mockServer({
      'GET /api/wg': json(fullWg()),
      'GET /api/tasks': json(taskList()),
      'GET /api/overview': json(planOverview()),
    });
    const { actor } = renderApp();
    await actor.click(await screen.findByRole('button', { name: 'Müll rausbringen tauschen' }));
    expect(await screen.findByLabelText('Deine Aufgabe')).toHaveValue(String(trash.id));
  });
});

describe('Angebote beantworten (US-F2-2)', () => {
  const accept = () => screen.getByRole('button', { name: 'Angebot von Ben zu Küche wischen annehmen' });

  it('AK-F2-2a nimmt an und sagt, wer jetzt was macht', async () => {
    const { actor, server } = await open({ 'POST /api/swaps/31/accept': json(offer({ status: 'accepted' })) });
    await actor.click(accept());
    expect(await screen.findByText('Getauscht: Du machst jetzt „Küche wischen“, Ben „Müll rausbringen“.')).toBeInTheDocument();
    await vi.waitFor(() => expect(server.sent('GET /api/swaps')).toHaveLength(2));
  });

  it('AK-F2-2b lehnt ab', async () => {
    const { actor } = await open({ 'POST /api/swaps/31/decline': json(offer({ status: 'declined' })) });
    await actor.click(screen.getByRole('button', { name: /Küche wischen ablehnen/ }));
    expect(await screen.findByText('Angebot abgelehnt.')).toBeInTheDocument();
  });

  it('AK-F2-2b zieht zurück', async () => {
    const { actor } = await open({ 'POST /api/swaps/32/withdraw': json(offer({ status: 'withdrawn' })) });
    await actor.click(screen.getByRole('button', { name: 'Angebot an Carla zu Pflanzen gießen zurückziehen' }));
    expect(await screen.findByText('Angebot zurückgezogen.')).toBeInTheDocument();
  });

  it('AK-F2-2c bietet „Annehmen“ nur für Angebote an mich und „Zurückziehen“ nur für meine', async () => {
    await open();
    expect(screen.getAllByRole('button', { name: /annehmen$/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /zurückziehen$/ })).toHaveLength(1);
  });

  it('AK-F2-2d erklärt ein nicht mehr offenes Angebot und lädt neu', async () => {
    const { actor, server } = await open({
      'POST /api/swaps/31/accept': fail(409, 'ANGEBOT_NICHT_OFFEN', 'Dieses Angebot gilt nicht mehr.'),
    });
    await actor.click(accept());
    expect(await screen.findByText('Dieses Angebot gilt nicht mehr. Die Ansicht wurde neu geladen.')).toBeInTheDocument();
    await vi.waitFor(() => expect(server.sent('GET /api/swaps')).toHaveLength(2));
  });

  it.each([
    [anna.id, /Du bist gerade weg/],
    [ben.id, /Ben ist gerade weg und kann deine Aufgabe/],
  ])('AK-F2-2e weist vor dem Annehmen auf Abwesende hin (%i)', async (id, hint) => {
    await open({ 'GET /api/wg': json(fullWg([id])) });
    expect(await screen.findByText(hint)).toBeInTheDocument();
  });

  it('AK-F2-2f zeigt „Für dich“, „Von dir“ und den Verlauf mit Status', async () => {
    await open();
    expect(screen.getByText(/an Carla: „Pflanzen gießen“/).closest('li')).toHaveTextContent('ohne Gegenleistung · gestern');
    expect(screen.getByText('Ben an dich: „Küche wischen“').closest('li')).toHaveTextContent('Abgelehnt · vor 2 Tagen');
  });

  it('AK-F2-2f zeigt Leerzustände', async () => {
    await open({ 'GET /api/swaps': json(swapList()) });
    expect(screen.getByText('Gerade keine Angebote für dich.')).toBeInTheDocument();
    expect(screen.getByText('Du hast nichts angeboten.')).toBeInTheDocument();
    expect(screen.getByText('Noch keine Tauschgeschäfte.')).toBeInTheDocument();
  });

  it('AK-F2-2f zeigt die Zahl in der Navigation auch beim Direktaufruf', async () => {
    await open();
    expect(await within(nav()).findByRole('link', { name: /Tausch\s*1\s*offene Anfrage$/ })).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: /Mein Plan\s*1/ })).toBeInTheDocument();
  });

  it('AK-M-1a macht den Tausch am Handy über „Mehr“ erreichbar', async () => {
    mockServer({ 'GET /api/swaps': json(swapList()), 'GET /api/tasks': json(taskList()) });
    const { actor } = renderApp('/mehr');
    await actor.click(await screen.findByRole('link', { name: /Zum Tausch/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Tausch' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '‹ Mehr' })).toBeInTheDocument();
  });
});
