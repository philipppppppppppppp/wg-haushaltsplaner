import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Wg } from '../../api/types';
import { fullWg } from '../../test-fixtures';
import { empty, fail, json, meInWg, mockServer, renderApp, user, type Routes } from '../../test-utils';

const asMember = json({ ...meInWg, wg: { id: 1, role: 'member' } });
const dialog = () => within(screen.getByRole('dialog'));
const section = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('section')!;
const text = (element: Element) => element.textContent!.replace(/\s+/g, ' ');

async function open(routes: Routes = {}, wg: Wg = fullWg([3])) {
  const server = mockServer({ 'GET /api/wg': json(wg), ...routes });
  const view = renderApp('/mehr');
  await screen.findByRole('heading', { name: 'WG Kastanie' });
  return { server, ...view };
}

const member = (name: string) =>
  within(section('WG Kastanie'))
    .getAllByRole('listitem')
    .find((item) => item.textContent!.includes(name))!;

async function ask(routes: Routes, button: string, wg?: Wg) {
  const view = await open(routes, wg);
  await view.actor.click(screen.getByRole('button', { name: button }));
  return view;
}

describe('Wege', () => {
  it('AK-M-1a führt zu Anwesenheit, Duellen, Tausch und Datenschutz', async () => {
    await open();
    const main = within(screen.getByRole('main'));
    for (const [name, href] of [
      [/^Zur Anwesenheit/, '/anwesenheit'],
      [/^Zu den Duellen/, '/duelle'],
      [/^Zum Tausch/, '/tausch'],
      [/^Datenschutz/, '/datenschutz'],
    ] as const) {
      expect(main.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    // Die ersten drei stehen ab Tablet in der Navigation, Datenschutz nur hier.
    expect(main.getByRole('link', { name: /^Datenschutz/ }).closest('li')).not.toHaveClass('wg-only-phone');
    expect(main.getByRole('link', { name: /^Zur Anwesenheit/ }).closest('li')).toHaveClass('wg-only-phone');
  });
});

describe('WG verwalten (US-A-5)', () => {
  it('AK-A-5a zeigt Name, Code, Mitglieder mit Rolle und „gerade weg“', async () => {
    await open();
    expect(screen.getByText('KASTANIE-7K2QXM')).toBeInTheDocument();
    expect(text(member('Anna'))).toContain('Anna (du)Admin');
    expect(text(member('Ben'))).toContain('BenMitglied');
    expect(text(member('Carla'))).toContain('CarlaMitglied, gerade weg');
    expect(screen.getByRole('heading', { name: '3 Mitglieder' })).toBeInTheDocument();
  });

  it('AK-A-5a Mitglieder sehen keine Verwaltung', async () => {
    await open({ 'GET /api/auth/me': asMember });
    expect(screen.queryByRole('button', { name: 'Neuer Code' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /entfernen|zum Admin/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Code kopieren' })).toBeInTheDocument();
  });

  it('AK-A-5b erneuert den Code erst nach Nachfrage', async () => {
    const { actor, server } = await ask({ 'POST /api/wg/code': json({ inviteCode: 'KASTANIE-M4PQ7R' }) }, 'Neuer Code');
    expect(dialog().getByText(/Der alte Code gilt dann nicht mehr/)).toBeInTheDocument();
    expect(server.sent('POST /api/wg/code')).toHaveLength(0);
    server.routes['GET /api/wg'] = json({ ...fullWg(), inviteCode: 'KASTANIE-M4PQ7R' });
    await actor.click(dialog().getByRole('button', { name: 'Neuer Code' }));
    expect(await screen.findByText('KASTANIE-M4PQ7R')).toBeInTheDocument();
    expect(screen.getByText('Neuer Einladungscode erstellt.')).toBeInTheDocument();
  });

  it('AK-A-5c macht zum Admin und sagt vorher, dass es bleibt', async () => {
    const { actor, server } = await ask({ 'POST /api/wg/members/2/admin': json(fullWg()) }, 'Ben zum Admin machen');
    expect(dialog().getByText(/lässt sich nicht zurücknehmen/)).toBeInTheDocument();
    await actor.click(dialog().getByRole('button', { name: 'Zum Admin machen' }));
    expect(await screen.findByText('Ben ist jetzt Admin.')).toBeInTheDocument();
    expect(server.sent('POST /api/wg/members/2/admin')).toHaveLength(1);
  });

  it('AK-A-5c zeigt eine Ablehnung des Servers im Dialog', async () => {
    const { actor } = await ask(
      { 'POST /api/wg/members/2/admin': fail(403, 'NUR_ADMIN', 'Das dürfen nur Admins.') },
      'Ben zum Admin machen',
    );
    await actor.click(dialog().getByRole('button', { name: 'Zum Admin machen' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('Das dürfen nur Admins.');
  });

  it('AK-A-5d entfernt erst nach Nachfrage und nennt die verteilten Aufgaben', async () => {
    const { actor, server } = await ask(
      { 'DELETE /api/wg/members/2': json({ reassignedCount: 2, undoUntil: '2026-12-26T12:10:00.000Z' }) },
      'Ben entfernen',
    );
    expect(dialog().getByText(/Offene Aufgaben gehen an die anderen/)).toBeInTheDocument();
    expect(server.sent('DELETE /api/wg/members/2')).toHaveLength(0);
    await actor.click(dialog().getByRole('button', { name: 'Entfernen' }));
    expect(await screen.findByText('Ben wurde entfernt. 2 Aufgaben wurden neu verteilt.')).toBeInTheDocument();
    expect(server.sent('DELETE /api/wg/members/2')).toHaveLength(1);
  });

  it('AK-A-5e holt das Mitglied mit „Rückgängig“ zurück', async () => {
    const { actor, server } = await ask(
      {
        'DELETE /api/wg/members/2': json({ reassignedCount: 0, undoUntil: '2026-12-26T12:10:00.000Z' }),
        'POST /api/wg/members/2/restore': json(fullWg()),
      },
      'Ben entfernen',
    );
    await actor.click(dialog().getByRole('button', { name: 'Entfernen' }));
    await actor.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    expect(server.sent('POST /api/wg/members/2/restore')).toHaveLength(1);
  });
});

describe('WG verlassen (US-A-6)', () => {
  const left = json({ wgDeleted: false, reassignedCount: 3, newAdmin: { id: 2, name: 'Ben', color: '#b35f0e', former: false } });

  it('AK-A-6a sagt vorher die Folgen und führt danach ins Onboarding', async () => {
    const wg = fullWg();
    wg.members[0]!.role = 'member';
    wg.members[1]!.role = 'admin';
    const { actor, server } = await ask({ 'GET /api/auth/me': asMember, 'POST /api/wg/leave': left }, 'WG verlassen', wg);
    const warning = dialog().getByText(/Deine offenen Aufgaben gehen an die anderen/);
    expect(warning).toHaveTextContent('nicht rückgängig');
    expect(warning).not.toHaveTextContent('wird Admin');
    expect(server.sent('POST /api/wg/leave')).toHaveLength(0);
    server.routes['GET /api/auth/me'] = json({ ...meInWg, wg: null });
    await actor.click(dialog().getByRole('button', { name: 'WG verlassen' }));
    expect(await screen.findByRole('heading', { name: 'Hallo Anna! Wo wohnst du?' })).toBeInTheDocument();
    expect(screen.getByText('Du hast die WG verlassen. 3 Aufgaben gingen an die anderen.')).toBeInTheDocument();
  });

  it('AK-A-6b sagt dem letzten Admin, wer Admin wird', async () => {
    await ask({}, 'WG verlassen');
    expect(dialog().getByText(/Ben wird Admin, weil sonst niemand/)).toBeInTheDocument();
  });

  it('AK-A-6c warnt das letzte Mitglied, dass die WG gelöscht wird', async () => {
    const alone = { ...fullWg(), members: fullWg().members.slice(0, 1) };
    await ask({}, 'WG verlassen', alone);
    expect(dialog().getByText(/Die WG wird mit allen Aufgaben, Ausgaben und Listen gelöscht/)).toBeInTheDocument();
  });
});

describe('Konto', () => {
  it('ändert den Namen und zeigt ihn sofort', async () => {
    const { actor, server } = await ask(
      { 'PATCH /api/auth/me': json({ user: { ...user, name: 'Anne' } }) },
      'Name ändern',
    );
    const field = dialog().getByLabelText('Dein Name');
    await actor.clear(field);
    await actor.click(dialog().getByRole('button', { name: 'Speichern' }));
    expect(field).toHaveAccessibleDescription(/Bitte gib deinen Namen ein/);
    await actor.type(field, 'Anne');
    await actor.click(dialog().getByRole('button', { name: 'Speichern' }));
    expect(await screen.findByText('Name geändert.')).toBeInTheDocument();
    expect(text(section('Dein Konto'))).toContain('Anneanna@wg.local, Admin');
    expect(server.sent('PATCH /api/auth/me')[0]?.body).toEqual({ name: 'Anne' });
  });

  it('AK-A-3b „Alle Anmeldungen beenden“ meldet nach Nachfrage überall ab', async () => {
    const { actor, server } = await ask({ 'POST /api/auth/logout-all': empty() }, 'Alle Anmeldungen beenden');
    expect(screen.getByRole('dialog')).toHaveTextContent('wenn du ein Gerät verloren hast');
    await actor.click(dialog().getByRole('button', { name: 'Alle beenden' }));
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
    expect(server.sent('POST /api/auth/logout-all')).toHaveLength(1);
  });
});

describe('Passwort ändern (US-A-7)', () => {
  async function fill(routes: Routes, current = 'passwort123', next = 'ein-neues-langes-passwort') {
    const view = await ask(routes, 'Passwort ändern');
    if (current) await view.actor.type(dialog().getByLabelText('Bisheriges Passwort'), current);
    if (next) await view.actor.type(dialog().getByLabelText('Neues Passwort'), next);
    await view.actor.click(dialog().getByRole('button', { name: 'Ändern' }));
    return view;
  }

  it('AK-A-7a bestätigt und lässt mich angemeldet', async () => {
    const { server } = await fill({ 'PUT /api/auth/password': empty() });
    expect(await screen.findByText(/Passwort geändert\./)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Mehr' })).toBeInTheDocument();
    expect(server.sent('PUT /api/auth/password')[0]?.body).toEqual({
      currentPassword: 'passwort123',
      newPassword: 'ein-neues-langes-passwort',
    });
  });

  it('AK-A-7b meldet das falsche alte Passwort am Feld', async () => {
    await fill({
      'PUT /api/auth/password': fail(403, 'PASSWORT_FALSCH', 'Das bisherige Passwort stimmt nicht.'),
    });
    const field = dialog().getByLabelText('Bisheriges Passwort');
    expect(await dialog().findByText('Das bisherige Passwort stimmt nicht.')).toBeInTheDocument();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveFocus();
  });

  it('AK-A-7b nennt bei zu vielen Versuchen die Wartezeit', async () => {
    await fill({
      'PUT /api/auth/password': fail(429, 'ZU_VIELE_VERSUCHE', 'Zu viele Versuche. Warte 15 Minuten.'),
    });
    expect(await dialog().findByRole('alert')).toHaveTextContent('Warte 15 Minuten');
  });

  it('AK-A-7c prüft die Länge vor dem Senden', async () => {
    const { server } = await fill({}, 'passwort123', 'kurz');
    expect(dialog().getByLabelText('Neues Passwort')).toHaveAccessibleDescription(/8 bis 128 Zeichen/);
    expect(server.sent('PUT /api/auth/password')).toHaveLength(0);
  });

  it('AK-A-7c zeigt die Meldung des Servers am neuen Passwort', async () => {
    await fill({
      'PUT /api/auth/password': fail(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe die Eingaben.', {
        newPassword: 'Dieses Passwort ist zu häufig. Nimm ein anderes.',
      }),
    });
    expect(await dialog().findByText(/zu häufig/)).toBeInTheDocument();
  });

  it('AK-A-7d sagt vorher, dass andere Geräte abgemeldet werden', async () => {
    await ask({}, 'Passwort ändern');
    expect(dialog().getByText(/Alle anderen Geräte werden abgemeldet/)).toBeInTheDocument();
  });

  it('AK-A-7e fehlt ohne Passwort (nur Apple oder Google)', async () => {
    await open({
      'GET /api/auth/me': json({ ...meInWg, user: { ...user, hasPassword: false, providers: ['apple'] } }),
    });
    expect(screen.queryByRole('button', { name: 'Passwort ändern' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Name ändern' })).toBeInTheDocument();
  });
});
