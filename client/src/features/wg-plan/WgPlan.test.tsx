import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TaskList } from '../../api/types';
import { anna, bath, fullWg, kitchen, plants, task, taskList, trash, windows, withOwnRole } from '../../test-fixtures';
import { fail, json, meInWg, mockServer, renderApp, type Routes } from '../../test-utils';

const card = (title: string) =>
  within(screen.getByRole('heading', { name: title }).closest('li')!);
const asMember: Routes = {
  'GET /api/auth/me': json({ ...meInWg, wg: { id: 1, role: 'member' } }),
  'GET /api/wg': json(withOwnRole(fullWg(), 'member')),
};

async function open(routes: Routes = {}, list: TaskList = taskList()) {
  const server = mockServer({
    'GET /api/wg': json(fullWg()),
    'GET /api/tasks': json(list),
    ...routes,
  });
  const view = renderApp('/wg-plan');
  await screen.findByRole('group', { name: 'Aufgaben filtern' });
  await screen.findByRole('link', { name: 'Mein Plan' });
  return { server, ...view };
}

describe('WG-Plan: ansehen und filtern (US-F1-4)', () => {
  it('AK-F1-4a zeigt alle Aufgaben mit Intervall, Person, Fälligkeit und „Danach“', async () => {
    await open();
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['Bad putzen', 'Müll rausbringen', 'Pflanzen gießen', 'Küche wischen', 'Fenster putzen']);
    const bathCard = card('Bad putzen');
    expect(bathCard.getByText('wöchentlich')).toBeInTheDocument();
    expect(bathCard.getByText('Du')).toBeInTheDocument();
    expect(bathCard.getByText('seit 2 Tagen fällig')).toBeInTheDocument();
    expect(bathCard.getByText('Danach Ben, Carla')).toBeInTheDocument();
    expect(card('Fenster putzen').getByText('pausiert')).toBeInTheDocument();
  });

  it('AK-F1-4b filtert nach Meine, Aktiv und Pausiert', async () => {
    const { actor } = await open();
    const shown = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    await actor.click(screen.getByRole('button', { name: 'Meine' }));
    expect(shown()).toEqual([bath.title, trash.title, plants.title]);
    await actor.click(screen.getByRole('button', { name: 'Aktiv' }));
    expect(shown()).toEqual([bath.title, trash.title, plants.title, kitchen.title]);
    await actor.click(screen.getByRole('button', { name: 'Pausiert' }));
    expect(shown()).toEqual([windows.title]);
    expect(screen.getByRole('button', { name: 'Pausiert' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('AK-F1-4b sagt bei leerem Filter „Nichts in diesem Filter“', async () => {
    const { actor } = await open({}, taskList([bath]));
    await actor.click(screen.getByRole('button', { name: 'Pausiert' }));
    expect(screen.getByRole('heading', { name: 'Nichts in diesem Filter' })).toBeInTheDocument();
  });

  it('AK-F1-4b bietet ohne Aufgaben an, die erste anzulegen', async () => {
    const { actor } = await open({}, taskList([]));
    await actor.click(screen.getByRole('button', { name: 'Erste Aufgabe anlegen' }));
    expect(screen.getByRole('dialog', { name: 'Neue Aufgabe' })).toBeInTheDocument();
  });

  it('AK-F1-4c pausiert und setzt fort und lädt neu', async () => {
    const { actor, server } = await open({
      'PATCH /api/tasks/11': json({ ...bath, paused: true }),
      'PATCH /api/tasks/15': json({ ...windows, paused: false }),
    });
    await actor.click(screen.getByRole('button', { name: 'Bad putzen pausieren' }));
    expect(await screen.findByText('„Bad putzen“ pausiert.')).toBeInTheDocument();
    expect(server.sent('PATCH /api/tasks/11')[0]?.body).toEqual({ paused: true });
    await actor.click(screen.getByRole('button', { name: 'Fenster putzen fortsetzen' }));
    expect(await screen.findByText('„Fenster putzen“ läuft wieder.')).toBeInTheDocument();
    expect(server.sent('PATCH /api/tasks/15')[0]?.body).toEqual({ paused: false });
    await vi.waitFor(() => expect(server.sent('GET /api/tasks').length).toBeGreaterThan(2));
  });

  it('AK-F1-3c zeigt „Erledigt“ nur an eigenen aktiven Aufgaben', async () => {
    const { server, actor } = await open({
      'POST /api/tasks/12/complete': fail(403, 'NICHT_ZUSTAENDIG', 'Das ist nicht deine Aufgabe.'),
    });
    expect(screen.queryByRole('button', { name: 'Küche wischen erledigt' })).not.toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Müll rausbringen erledigt' }));
    expect(
      await screen.findByText('Das ist nicht deine Aufgabe. Die Ansicht wurde neu geladen.'),
    ).toBeInTheDocument();
    expect(server.sent('POST /api/tasks/12/complete')[0]?.body).toEqual({ dueDate: trash.dueDate });
  });

  it('AK-F1-2a nennt, wer gerade weg ist', async () => {
    await open({ 'GET /api/wg': json(fullWg([2])) });
    expect(await screen.findByText(/Gerade weg:/)).toHaveTextContent('Gerade weg: Ben.');
  });
});

describe('WG-Plan: anlegen und bearbeiten (US-F1-1)', () => {
  const create = async (routes: Routes) => {
    const view = await open(routes);
    await view.actor.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    return { ...view, dialog: within(screen.getByRole('dialog')) };
  };

  it('AK-F1-1a legt ohne Person an und nennt, wer anfängt', async () => {
    const { actor, server, dialog } = await create({
      'POST /api/tasks': json(task({ id: 40, title: 'Fegen', assignee: { ...anna, id: 2, name: 'Ben' } }), 201),
    });
    expect(dialog.getByLabelText('Was ist zu tun?')).toHaveFocus();
    await actor.keyboard('  Fegen {Enter}');
    expect(await screen.findByText('„Fegen“ angelegt. Zuerst dran: Ben.')).toBeInTheDocument();
    expect(server.sent('POST /api/tasks')[0]?.body).toEqual({ title: 'Fegen', intervalDays: 7, dueDate: '2026-12-26' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('AK-F1-1b nennt abwesende Personen als „gerade weg“ und lässt sie wählen', async () => {
    const { actor, server, dialog } = await create({
      'GET /api/wg': json(fullWg([2])),
      'POST /api/tasks': json(task({ id: 40, title: 'Fegen' }), 201),
    });
    await actor.type(dialog.getByLabelText('Was ist zu tun?'), 'Fegen');
    await actor.selectOptions(dialog.getByLabelText('Wer fängt an?'), 'Ben (gerade weg)');
    await actor.selectOptions(dialog.getByLabelText('Wie oft?'), 'täglich');
    await actor.click(dialog.getByRole('button', { name: 'Aufgabe anlegen' }));
    await screen.findByText(/angelegt. Zuerst dran: du./);
    expect(server.sent('POST /api/tasks')[0]?.body).toMatchObject({ assigneeId: 2, intervalDays: 1 });
  });

  it('AK-F1-1c prüft Titel und Datum, ohne etwas zu senden', async () => {
    const { actor, server, dialog } = await create({});
    await actor.clear(dialog.getByLabelText('Erstmals fällig'));
    await actor.click(dialog.getByRole('button', { name: 'Aufgabe anlegen' }));
    expect(dialog.getByText(/Gib der Aufgabe einen Namen/)).toBeInTheDocument();
    expect(dialog.getByText('Wähle ein gültiges Datum.')).toBeInTheDocument();
    expect(dialog.getByLabelText('Was ist zu tun?')).toHaveFocus();
    expect(dialog.getByLabelText('Was ist zu tun?')).toHaveAttribute('maxlength', '60');
    expect(server.sent('POST /api/tasks')).toHaveLength(0);
  });

  it('AK-F1-1c zeigt die Meldung des Servers am Feld und behält die Eingabe', async () => {
    const { actor, dialog } = await create({
      'POST /api/tasks': fail(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', { title: 'Der Name ist zu lang.' }),
    });
    await actor.type(dialog.getByLabelText('Was ist zu tun?'), 'Fegen{Enter}');
    expect(await dialog.findByText('Der Name ist zu lang.')).toBeInTheDocument();
    expect(dialog.getByLabelText('Was ist zu tun?')).toHaveValue('Fegen');
  });

  it('AK-F1-1c behält beim Anlegen die Eingaben, wenn die gewählte Person nicht mehr in der WG ist', async () => {
    const { actor, server } = await open({
      'POST /api/tasks': fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht (mehr). Lade die Seite neu.'),
    });
    await actor.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Neue Aufgabe' }));
    await actor.type(dialog.getByLabelText('Was ist zu tun?'), 'Flur saugen');
    await actor.selectOptions(dialog.getByLabelText('Wer fängt an?'), 'Ben');
    const loads = server.sent('GET /api/wg').length;
    await actor.click(dialog.getByRole('button', { name: 'Aufgabe anlegen' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Diese Person ist nicht mehr in der WG. Wähle jemand anderen.',
    );
    expect(dialog.getByLabelText('Was ist zu tun?')).toHaveValue('Flur saugen');
    await vi.waitFor(() => expect(server.sent('GET /api/wg').length).toBeGreaterThan(loads));
  });

  it('AK-F1-1d sendet beim Bearbeiten nur das Geänderte', async () => {
    const { actor, server } = await open({ 'PATCH /api/tasks/11': json(bath) });
    await actor.click(screen.getByRole('button', { name: 'Bad putzen bearbeiten' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Aufgabe bearbeiten' }));
    await actor.selectOptions(dialog.getByLabelText('Zuständig'), 'Carla');
    await actor.click(dialog.getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText('Gespeichert.')).toBeInTheDocument();
    expect(server.sent('PATCH /api/tasks/11')[0]?.body).toEqual({ assigneeId: 3 });
  });

  it('AK-F1-1d schließt bei inzwischen gelöschter Aufgabe, erklärt es und lädt neu', async () => {
    const { actor, server } = await open({
      'PATCH /api/tasks/11': fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht (mehr). Lade die Seite neu.'),
    });
    await actor.click(screen.getByRole('button', { name: 'Bad putzen bearbeiten' }));
    await actor.type(screen.getByLabelText('Was ist zu tun?'), ' gründlich');
    await actor.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText(/^Nicht gespeichert: .*Die Ansicht wurde neu geladen\.$/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/Lade die Seite neu/)).not.toBeInTheDocument();
    await vi.waitFor(() => expect(server.sent('GET /api/tasks')).toHaveLength(2));
  });

  it('AK-F1-1d sendet ohne Änderung nichts; Escape schließt und gibt den Fokus zurück', async () => {
    const { actor, server } = await open();
    const edit = screen.getByRole('button', { name: 'Bad putzen bearbeiten' });
    await actor.click(edit);
    await actor.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(server.sent('PATCH /api/tasks/11')).toHaveLength(0);
    await actor.click(edit);
    await actor.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(edit).toHaveFocus();
  });
});

describe('WG-Plan: eigene Rolle', () => {
  it('AK-F1-5a gibt „Löschen“ frei, sobald die geladene WG mich als Admin zeigt', async () => {
    await open({ 'GET /api/auth/me': asMember['GET /api/auth/me']! });
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Bad putzen löschen' })).toBeEnabled());
  });
});

describe('WG-Plan: löschen (US-F1-5)', () => {
  const remove = 'DELETE /api/tasks/11';
  const window = { undoUntil: '2026-12-26T12:10:00.000Z' };

  it('AK-F1-5a sperrt „Löschen“ für Mitglieder mit sichtbarer Erklärung', async () => {
    await open(asMember);
    const button = screen.getByRole('button', { name: 'Bad putzen löschen' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('Löschen dürfen nur Admins.');
  });

  it('AK-F1-5b löscht erst nach Bestätigung; „Abbrechen“ ist vorausgewählt', async () => {
    const { actor, server } = await open({ [remove]: json(window) });
    await actor.click(screen.getByRole('button', { name: 'Bad putzen löschen' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Aufgabe löschen?' }));
    expect(dialog.getByRole('button', { name: 'Abbrechen' })).toHaveFocus();
    expect(server.sent(remove)).toHaveLength(0);
    await actor.click(dialog.getByRole('button', { name: 'Löschen' }));
    expect(await screen.findByText('Aufgabe gelöscht.')).toBeInTheDocument();
    expect(server.sent(remove)).toHaveLength(1);
  });

  it('AK-F1-5b zeigt den Fehler im Dialog', async () => {
    const { actor } = await open({ [remove]: fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht (mehr).') });
    await actor.click(screen.getByRole('button', { name: 'Bad putzen löschen' }));
    await actor.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Das gibt es nicht (mehr).');
  });

  it('AK-F1-5c stellt mit „Rückgängig“ wieder her', async () => {
    const { actor, server } = await open({ [remove]: json(window), 'POST /api/tasks/11/restore': json(bath) });
    await actor.click(screen.getByRole('button', { name: 'Bad putzen löschen' }));
    await actor.click(screen.getByRole('button', { name: 'Löschen' }));
    await actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    await vi.waitFor(() => expect(server.sent('POST /api/tasks/11/restore')).toHaveLength(1));
  });
});
