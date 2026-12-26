/* Die App bleibt offen, während andere beitreten, gehen und handeln (#51). */
import { act, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setRequestCounts } from '../lib/counts';
import { RETURN_GAP_MS } from '../lib/useRefreshOnReturn';
import { fullWg, offer, planOverview, swapList, taskList, bath, trash } from '../test-fixtures';
import { fail, json, mockServer, renderApp, wg, type Routes } from '../test-utils';

const alone = wg;
const flat = fullWg();
const nav = () => screen.getByRole('navigation', { name: 'Hauptnavigation' });
const options = (label: string) =>
  within(screen.getByLabelText(label))
    .getAllByRole('option')
    .map((option) => option.textContent);

let clock: number;
beforeEach(() => {
  setRequestCounts();
  clock = Date.parse('2026-12-26T10:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => clock);
});

/** Zurück zum Fenster, so wie der Browser es meldet. */
async function comeBack(after = RETURN_GAP_MS) {
  clock += after;
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
}

async function open(routes: Routes = {}, path = '/') {
  const server = mockServer({
    'GET /api/wg': json(alone),
    'GET /api/tasks': json(taskList()),
    'GET /api/swaps': json(swapList()),
    'GET /api/overview': json(planOverview()),
    ...routes,
  });
  const view = renderApp(path);
  await screen.findByRole('link', { name: 'Mein Plan' });
  await screen.findAllByText(alone.name);
  const join = () => (server.routes['GET /api/wg'] = json(flat));
  const leave = () => (server.routes['GET /api/wg'] = json(alone));
  return { server, join, leave, ...view };
}

describe('Neue Mitbewohner erscheinen ohne Neuladen (#51)', () => {
  it('beim Bereichswechsel', async () => {
    const { actor, join, server } = await open();
    await screen.findByRole('heading', { name: 'Hol deine WG dazu' });
    expect(server.sent('GET /api/wg')).toHaveLength(1);
    join();
    await actor.click(within(nav()).getByRole('link', { name: 'WG-Plan' }));
    await vi.waitFor(() => expect(server.sent('GET /api/wg')).toHaveLength(2));
    await actor.click(within(nav()).getByRole('link', { name: 'Mein Plan' }));
    await screen.findByRole('heading', { name: 'Meine Aufgaben' });
    expect(screen.queryByRole('heading', { name: 'Hol deine WG dazu' })).not.toBeInTheDocument();
  });

  it('bei der Rückkehr zum Fenster, gedrosselt und nicht im Hintergrund', async () => {
    const { join, server } = await open();
    await screen.findByRole('heading', { name: 'Hol deine WG dazu' });
    join();
    await comeBack(RETURN_GAP_MS - 1);
    expect(server.sent('GET /api/wg')).toHaveLength(1);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    await comeBack();
    expect(server.sent('GET /api/wg')).toHaveLength(1);
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    await comeBack(0);
    // „visibilitychange“ und „focus“ zusammen ergeben eine Anfrage.
    expect(server.sent('GET /api/wg')).toHaveLength(2);
    expect(screen.queryByRole('heading', { name: 'Hol deine WG dazu' })).not.toBeInTheDocument();
  });

  it('beim Öffnen von „Neue Aufgabe“; Eingaben bleiben', async () => {
    const { actor, join } = await open({}, '/wg-plan');
    await screen.findByRole('heading', { name: bath.title });
    join();
    await actor.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    await actor.type(screen.getByLabelText('Was ist zu tun?'), 'Fegen');
    await vi.waitFor(() => expect(options('Wer fängt an?')).toContain('Ben'));
    await comeBack();
    expect(screen.getByLabelText('Was ist zu tun?')).toHaveValue('Fegen');
  });

  it('beim Öffnen von „Tausch anbieten“', async () => {
    const { actor, join } = await open({}, '/tausch');
    await screen.findByRole('heading', { name: 'Für dich' });
    join();
    await actor.click(screen.getByRole('button', { name: 'Tausch anbieten' }));
    await screen.findByLabelText('An wen?');
    expect(options('An wen?')).toEqual(['Ben', 'Carla']);
  });
});

describe('Wer geht, verschwindet auf demselben Weg (#51)', () => {
  const inFlat = { 'GET /api/wg': json(flat) };

  it('beim Öffnen des Dialogs und als Vorauswahl', async () => {
    const { actor, leave, server } = await open(inFlat, '/tausch');
    await screen.findByRole('heading', { name: 'Für dich' });
    server.routes['GET /api/wg'] = json({ ...flat, members: [flat.members[0]!, flat.members[2]!] });
    await actor.click(screen.getByRole('button', { name: 'Tausch anbieten' }));
    await screen.findByLabelText('An wen?');
    await vi.waitFor(() => expect(options('An wen?')).toEqual(['Carla']));
    leave();
    await comeBack();
    expect(screen.getByRole('dialog')).toHaveTextContent('Du bist noch allein in der WG.');
  });

  it('eine schon gewählte Person wird nicht still ersetzt', async () => {
    const { actor, server } = await open(inFlat, '/wg-plan');
    await screen.findByRole('heading', { name: bath.title });
    await actor.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    await actor.selectOptions(screen.getByLabelText('Wer fängt an?'), 'Ben');
    server.routes['GET /api/wg'] = json({ ...flat, members: [flat.members[0]!, flat.members[2]!] });
    await comeBack();
    expect(options('Wer fängt an?')).toEqual([
      'Automatisch: wer am wenigsten hat',
      'Ich',
      'Carla',
      'Ben (nicht mehr dabei)',
    ]);
    expect(screen.getByLabelText('Wer fängt an?')).toHaveValue('2');
    await actor.selectOptions(screen.getByLabelText('Wer fängt an?'), 'Carla');
    expect(options('Wer fängt an?')).not.toContain('Ben (nicht mehr dabei)');
  });

  it('gilt auch für die gewählte Person beim Tausch', async () => {
    const { actor, server } = await open(inFlat, '/tausch');
    await screen.findByRole('heading', { name: 'Für dich' });
    await actor.click(screen.getByRole('button', { name: 'Tausch anbieten' }));
    await actor.selectOptions(await screen.findByLabelText('An wen?'), 'Carla');
    server.routes['GET /api/wg'] = json({ ...flat, members: flat.members.slice(0, 2) });
    await comeBack();
    expect(options('An wen?')).toEqual(['Ben', 'Carla (nicht mehr dabei)']);
    expect(screen.getByLabelText('An wen?')).toHaveValue('3');
  });
});

describe('Server kurz nicht erreichbar: Die Ansicht bleibt stehen (#51)', () => {
  const down = fail(500, 'INTERNER_FEHLER', 'Da ist etwas schiefgelaufen.');

  it.each([
    ['/', 'GET /api/overview', 'Meine Aufgaben'],
    ['/wg-plan', 'GET /api/tasks', bath.title],
    ['/tausch', 'GET /api/swaps', 'Für dich'],
  ])('ohne Fehlermeldung und ohne Flackern auf %s', async (path, key, heading) => {
    const { server } = await open({}, path);
    await screen.findByRole('heading', { name: heading });
    server.routes['GET /api/wg'] = down;
    server.routes[key] = down;
    await comeBack();
    expect(server.sent(key).length).toBeGreaterThan(1);
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getAllByText(alone.name).length).toBeGreaterThan(0);
  });
});

describe('Listen bei der Rückkehr zum Fenster (#51)', () => {
  it.each([
    ['/', 'GET /api/overview', json(planOverview({ myTasks: [trash] })), bath.title],
    ['/wg-plan', 'GET /api/tasks', json(taskList([trash])), bath.title],
    ['/tausch', 'GET /api/swaps', json(swapList({ incoming: [offer()] })), 'Gerade keine Angebote für dich.'],
  ])('zeigen auf %s den neuen Stand', async (path, key, next, gone) => {
    const { server } = await open({}, path);
    await screen.findByText(gone);
    server.routes[key] = next;
    await comeBack();
    expect(screen.queryByText(gone)).not.toBeInTheDocument();
  });

  it('aktualisieren auch den Zähler, in der Einzahl beschriftet', async () => {
    const { server } = await open({}, '/wg-plan');
    await screen.findByRole('heading', { name: bath.title });
    server.routes['GET /api/overview'] = json(
      planOverview({ counts: { incomingSwaps: 1, incomingDuels: 0 } }),
    );
    await comeBack();
    expect(
      await within(nav()).findByRole('link', { name: /Tausch\s*1\s*offene Anfrage$/ }),
    ).toBeInTheDocument();
  });
});
