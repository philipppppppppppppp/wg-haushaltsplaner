/* Eine getroffene Auswahl wechselt nie von selbst, auch wenn im Hintergrund nachgeladen wird (#51). */
import { act, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STALE_MESSAGE } from '../lib/useHeldChoice';
import { RETURN_GAP_MS } from '../lib/useRefreshOnReturn';
import { bath, ben, fullWg, kitchen, offer, plants, swapList, task, taskList, trash } from '../test-fixtures';
import { fail, json, mockServer, renderApp } from '../test-utils';

const flat = fullWg();
const counterTitle = `${kitchen.title} · morgen`;
const select = (label: string) => screen.getByLabelText<HTMLSelectElement>(label);
const chosen = (label: string) => select(label).selectedOptions[0]!.textContent;
const options = (label: string) =>
  within(select(label))
    .getAllByRole('option')
    .map((option) => option.textContent);

let clock: number;
beforeEach(() => {
  clock = Date.parse('2026-12-26T10:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => clock);
});

async function comeBack() {
  clock += RETURN_GAP_MS;
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });
}

async function open(path: string) {
  const server = mockServer({
    'GET /api/wg': json(flat),
    'GET /api/tasks': json(taskList()),
    'GET /api/swaps': json(swapList()),
    'POST /api/swaps': json(offer(), 201),
  });
  const view = renderApp(path);
  await screen.findAllByText(flat.name);
  const tasks = (list: Parameters<typeof taskList>[0]) =>
    (server.routes['GET /api/tasks'] = json(taskList(list)));
  const members = (...ids: number[]) =>
    (server.routes['GET /api/wg'] = json({
      ...flat,
      members: flat.members.filter((member) => ids.includes(member.id)),
    }));
  return { server, tasks, members, ...view };
}

async function swapDialog() {
  const view = await open('/tausch');
  await screen.findByRole('heading', { name: 'Für dich' });
  await view.actor.click(screen.getByRole('button', { name: 'Tausch anbieten' }));
  await screen.findByLabelText('Deine Aufgabe');
  const send = () => view.actor.click(screen.getByRole('button', { name: 'Angebot senden' }));
  return { ...view, send };
}

/** Markiert, gemeldet, nichts gesendet. */
function expectBlocked(label: string, marked: string) {
  expect(chosen(label)).toBe(marked);
  expect(select(label)).toHaveAccessibleDescription(expect.stringContaining(STALE_MESSAGE));
  expect(select(label)).toHaveAttribute('aria-invalid', 'true');
}

describe('Tausch-Dialog bei Rückkehr zum Fenster (#51)', () => {
  it('lädt die Aufgaben nach', async () => {
    const { tasks } = await swapDialog();
    tasks([bath, trash, kitchen, task({ id: 77, title: 'Neu dazu' })]);
    await comeBack();
    expect(options('Deine Aufgabe')).toContain('Neu dazu · heute');
    expect(options('Deine Aufgabe')).not.toContain(`${plants.title} · Di., 05.01.`);
  });

  it('„Im Gegenzug“: eine weggefallene Gegenaufgabe wird nie still zu „Nichts“', async () => {
    const { actor, server, tasks, send } = await swapDialog();
    await actor.selectOptions(select('Im Gegenzug'), counterTitle);
    tasks([bath, trash, plants]);
    await comeBack();
    expectBlocked('Im Gegenzug', `${kitchen.title} (nicht mehr verfügbar)`);
    await send();
    expect(server.sent('POST /api/swaps')).toHaveLength(0);
    expect(select('Im Gegenzug')).toHaveFocus();
    await actor.selectOptions(select('Im Gegenzug'), 'Nichts, einfach abgeben');
    expect(select('Im Gegenzug')).not.toHaveAttribute('aria-invalid');
    await send();
    expect(server.sent('POST /api/swaps')[0]?.body).toEqual({ taskId: bath.id, toUserId: ben.id });
  });

  it.each([
    ['die Vorauswahl', null, bath, [trash, plants, kitchen]],
    ['die gewählte Aufgabe', `${trash.title} · heute`, trash, [bath, plants, kitchen]],
  ])('„Deine Aufgabe“: %s wird nicht durch eine andere ersetzt', async (_, pick, gone, rest) => {
    const { actor, server, tasks, send } = await swapDialog();
    if (pick) await actor.selectOptions(select('Deine Aufgabe'), pick);
    tasks(rest);
    await comeBack();
    expectBlocked('Deine Aufgabe', `${gone.title} (nicht mehr verfügbar)`);
    await send();
    expect(server.sent('POST /api/swaps')).toHaveLength(0);
  });

  it('„An wen“: wer nicht mehr da ist, wird nicht ersetzt; neue Wahl setzt die Gegenleistung zurück', async () => {
    const { actor, server, members, send } = await swapDialog();
    await actor.selectOptions(select('Im Gegenzug'), counterTitle);
    members(1, 3);
    await comeBack();
    expectBlocked('An wen?', 'Ben (nicht mehr verfügbar)');
    await send();
    expect(server.sent('POST /api/swaps')).toHaveLength(0);
    await actor.selectOptions(select('An wen?'), 'Carla');
    expect(chosen('Im Gegenzug')).toBe('Nichts, einfach abgeben');
    await send();
    expect(server.sent('POST /api/swaps')[0]?.body).toEqual({ taskId: bath.id, toUserId: 3 });
  });

  it('bleibt mit allen Eingaben stehen, wenn gar nichts mehr zu wählen ist', async () => {
    const { members, tasks } = await swapDialog();
    members(1);
    tasks([]);
    await comeBack();
    expectBlocked('Deine Aufgabe', `${bath.title} (nicht mehr verfügbar)`);
    expectBlocked('An wen?', 'Ben (nicht mehr verfügbar)');
  });

  it('hält die Wahl auch nach einer Ablehnung durch den Server fest', async () => {
    const { actor, server, tasks, send } = await swapDialog();
    await actor.selectOptions(select('Im Gegenzug'), counterTitle);
    server.routes['POST /api/swaps'] = fail(409, 'GEGENAUFGABE_PASST_NICHT', 'Die Gegenaufgabe passt nicht mehr.');
    tasks([bath, trash, plants]);
    await send();
    await vi.waitFor(() => expectBlocked('Im Gegenzug', `${kitchen.title} (nicht mehr verfügbar)`));
  });
});

describe('„Wer fängt an?“ und „Zuständig“ (#51)', () => {
  async function wgPlan() {
    const view = await open('/wg-plan');
    await screen.findByRole('heading', { name: bath.title });
    return view;
  }

  it.each([
    ['Neue Aufgabe', 'Wer fängt an?', 'Aufgabe anlegen'],
    [`${bath.title} bearbeiten`, 'Zuständig', 'Speichern'],
  ])('„%s“: eine weggefallene Person bleibt markiert und blockiert das Absenden', async (button, label, submit) => {
    const { actor, server, members } = await wgPlan();
    await actor.click(screen.getByRole('button', { name: button }));
    await actor.type(screen.getByLabelText('Was ist zu tun?'), 'Fegen');
    await actor.selectOptions(select(label), 'Ben');
    members(1, 3);
    await comeBack();
    expectBlocked(label, 'Ben (nicht mehr verfügbar)');
    await actor.click(screen.getByRole('button', { name: submit }));
    expect(server.calls.filter((call) => ['POST', 'PATCH'].includes(call.method))).toHaveLength(0);
    await actor.selectOptions(select(label), 'Carla');
    expect(options(label)).not.toContain('Ben (nicht mehr verfügbar)');
  });
});
