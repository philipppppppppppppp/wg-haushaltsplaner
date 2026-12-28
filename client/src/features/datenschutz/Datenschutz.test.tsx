import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountExport } from '../../api/types';
import { anna, ben, bath, finishedDuel, offer } from '../../test-fixtures';
import { empty, fail, json, meInWg, mockServer, offline, renderApp, unauthorized, user, type Routes } from '../../test-utils';

// Ein kleiner Cache-Ordner im Speicher, damit die Tests sehen, was nach jedem Schritt noch liegt.
const native = vi.hoisted(() => {
  const files = new Set<string>();
  return {
    files,
    writeFile: vi.fn(async ({ path }: { path: string }) => {
      files.add(path);
      return { uri: 'file:///cache/daten.json' };
    }),
    deleteFile: vi.fn(async ({ path }: { path: string }) => {
      files.delete(path);
    }),
    share: vi.fn(async () => {}),
    readdir: vi.fn(async () => ({ files: [...files].map((name) => ({ name })) })),
  };
});
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: native.writeFile, deleteFile: native.deleteFile, readdir: native.readdir },
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));
vi.mock('@capacitor/share', () => ({ Share: { share: native.share } }));

const data: AccountExport = {
  exportedAt: '2026-12-26T12:00:00.000Z',
  account: { name: 'Anna', email: 'anna@wg.local', signInMethods: ['password'], role: 'admin' },
  wg: { name: 'WG Kastanie' },
  tasks: [bath],
  completions: [{ id: 41, taskId: 11, title: 'Bad putzen', person: anna, date: '2026-12-26' }],
  swaps: [offer()],
  duels: [finishedDuel()],
  expenses: [
    { id: 51, title: 'Wocheneinkauf', category: 'groceries', date: '2026-12-20', amountCents: 1000, payer: anna, shares: [{ person: anna, amountCents: 1000 }], myShareCents: 1000 },
  ],
  payments: [{ id: 61, from: ben, to: anna, amountCents: 333, date: '2026-12-26' }],
  absences: [],
  shoppingItems: [],
};

const socialUser = { ...user, hasPassword: false, providers: ['apple' as const] };
const social = json({ ...meInWg, user: socialUser });
const dialog = () => within(screen.getByRole('dialog'));

async function open(routes: Routes = {}) {
  const server = mockServer({ 'GET /api/account/export': json(data), ...routes });
  const view = renderApp('/datenschutz');
  await screen.findByRole('heading', { level: 1, name: 'Datenschutz' });
  return { server, ...view };
}

async function press(routes: Routes, name: string) {
  const view = await open(routes);
  await view.actor.click(screen.getByRole('button', { name }));
  return view;
}

const loaded = () => dialog().findByRole('button', { name: 'Als Datei laden' });

describe('Seite (US-D-1)', () => {
  it('AK-D-1c nennt in Alltagssprache, was gespeichert wird, ohne Werbung und Tracking', async () => {
    await open();
    const main = screen.getByRole('main');
    for (const heading of ['Was wir speichern', 'Wer es sieht', 'Wie lange', 'Keine Werbung, kein Tracking']) {
      expect(within(main).getByRole('heading', { name: heading })).toBeInTheDocument();
    }
    expect(main).toHaveTextContent('Deinen Namen und deine E-Mail-Adresse.');
    expect(main).toHaveTextContent('Wer den Server betreibt, kann technisch auf die Datenbank zugreifen.');
  });

  it('AK-D-1c verspricht nur, was der Server einhält', async () => {
    await open();
    const main = screen.getByRole('main');
    expect(main).toHaveTextContent('Dein Passwort nur als Prüfwert. Niemand kann es lesen, auch wir nicht.');
    // Der Zähler der Versuchsgrenzen hält eine Adresse bis zu zwei Fenster lang (je 1 Stunde).
    expect(main).toHaveTextContent('Deine IP-Adresse merkt sich der Server höchstens zwei Stunden');
    // Aufgeräumt wird einmal am Tag; Aufgaben mit Tausch oder Duell bleiben.
    expect(main).toHaveTextContent('wird spätestens einen Tag später entfernt');
    expect(main).toHaveTextContent('um die getauscht oder gespielt wurde, bleibt im Verlauf');
    // Die Auskunft enthält die aktuelle WG, nicht frühere.
    expect(main).toHaveTextContent('die Angaben zu deinem Konto und deine Einträge in deiner WG');
  });

  it('AK-D-1a geht auch ohne WG, vom Onboarding aus', async () => {
    mockServer({ 'GET /api/auth/me': json({ user, wg: null }), 'GET /api/account/export': json(data) });
    const { actor } = renderApp('/onboarding');
    await actor.click(await screen.findByRole('link', { name: 'Datenschutz und Konto' }));
    expect(await screen.findByRole('button', { name: 'Konto löschen' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zurück' })).toHaveAttribute('href', '/onboarding');
  });
});

describe('Meine Daten (AK-D-1a)', () => {
  it('AK-D-1a zeigt die Auskunft lesbar und als JSON', async () => {
    await press({}, 'Meine Daten ansehen');
    await loaded();
    const box = screen.getByRole('dialog');
    for (const line of [
      'anna@wg.local',
      'E-Mail und Passwort',
      'Bad putzen, wöchentlich',
      'Ben an Anna: Küche wischen, offen',
      'Ben gegen Anna, gespielt, Mi., 23.12.',
      'Ben an Anna: 3,33',
      'Keine Einträge.',
    ]) {
      expect(box.textContent!.replace(/\s/g, ' ')).toContain(line);
    }
    expect(JSON.parse(dialog().getByRole('region', { name: 'Daten als JSON' }).textContent!)).toEqual(data);
  });

  it('AK-D-1a kopiert das JSON', async () => {
    const { actor } = await press({}, 'Meine Daten ansehen');
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await actor.click(await dialog().findByRole('button', { name: 'Kopieren' }));
    expect(await screen.findByText('Daten kopiert.')).toBeInTheDocument();
    expect(JSON.parse(write.mock.calls[0]![0])).toEqual(data);
    write.mockRejectedValueOnce(new Error('gesperrt'));
    await actor.click(dialog().getByRole('button', { name: 'Kopieren' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('Lade stattdessen die Datei');
  });

  it('AK-D-1a lädt im Browser eine JSON-Datei', async () => {
    const create = vi.fn<(blob: Blob) => string>(() => 'blob:daten');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { actor } = await press({}, 'Meine Daten ansehen');
    await actor.click(await loaded());
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('wg-planer-daten-2026-12-26.json');
    expect(JSON.parse(await create.mock.calls[0]![0].text())).toEqual(data);
  });

  it('AK-M-1d bietet bei einem Fehler „Erneut versuchen“', async () => {
    const { actor, server } = await press({ 'GET /api/account/export': offline }, 'Meine Daten ansehen');
    expect(await dialog().findByRole('alert')).toHaveTextContent('Keine Verbindung');
    server.routes['GET /api/account/export'] = json(data);
    await actor.click(dialog().getByRole('button', { name: 'Erneut versuchen' }));
    expect(await loaded()).toBeInTheDocument();
  });
});

describe('Konto löschen (US-D-2)', () => {
  const remove = 'Konto endgültig löschen';
  const submit = () => dialog().getByRole('button', { name: remove });

  it('AK-D-2d warnt vorher, dass es nicht rückgängig geht', async () => {
    const { server } = await press({}, 'Konto löschen');
    expect(dialog().getByText('Das lässt sich nicht rückgängig machen.')).toBeInTheDocument();
    expect(server.sent('DELETE /api/account')).toHaveLength(0);
    expect(dialog().queryByText(/Apple/)).not.toBeInTheDocument();
  });

  it('AK-D-2a löscht mit Passwort, zeigt die Anmeldung und räumt das Gerät auf', async () => {
    localStorage.setItem('wg-spiel:duel-1', '{}');
    localStorage.setItem('wg-last-payer-1', '2');
    localStorage.setItem('wg.theme', 'dark');
    const { actor, server } = await press({ 'DELETE /api/account': empty() }, 'Konto löschen');
    await actor.type(dialog().getByLabelText('Dein Passwort'), 'passwort123');
    await actor.click(submit());
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
    expect(screen.getByText('Dein Konto ist gelöscht.')).toBeInTheDocument();
    expect(server.sent('DELETE /api/account')[0]?.body).toEqual({ password: 'passwort123' });
    expect(Object.keys(localStorage)).toEqual(['wg.theme']);
  });

  it('AK-D-2a meldet das falsche Passwort am Feld, nichts wird gelöscht', async () => {
    const { actor } = await press(
      { 'DELETE /api/account': fail(403, 'PASSWORT_FALSCH', 'Das Passwort stimmt nicht.') },
      'Konto löschen',
    );
    await actor.click(submit());
    expect(dialog().getByLabelText('Dein Passwort')).toHaveAccessibleDescription(/gib dein Passwort ein/);
    await actor.type(dialog().getByLabelText('Dein Passwort'), 'falsch-falsch');
    await actor.click(submit());
    expect(await dialog().findByText('Das Passwort stimmt nicht.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Datenschutz' })).toBeInTheDocument();
  });

  it('AK-D-2b ohne Passwort bestätigt das Wort „LÖSCHEN“', async () => {
    const { actor, server } = await press(
      { 'GET /api/auth/me': social, 'DELETE /api/account': empty() },
      'Konto löschen',
    );
    expect(dialog().getByText(/Apple-Kontos/)).toBeInTheDocument();
    const field = dialog().getByLabelText('Tippe LÖSCHEN zur Bestätigung');
    await actor.type(field, 'ja');
    await actor.click(submit());
    expect(field).toHaveAccessibleDescription(/genau das Wort LÖSCHEN/);
    expect(server.sent('DELETE /api/account')).toHaveLength(0);
    await actor.clear(field);
    await actor.type(field, 'LÖSCHEN');
    await actor.click(submit());
    expect(await screen.findByText('Dein Konto ist gelöscht.')).toBeInTheDocument();
    expect(server.sent('DELETE /api/account')[0]?.body).toEqual({ confirm: 'LÖSCHEN' });
  });

  it('AK-D-2c sagt, was mit Aufgaben, WG und Ausgaben geschieht', async () => {
    await press({}, 'Konto löschen');
    expect(screen.getByRole('dialog')).toHaveTextContent('Deine offenen Aufgaben gehen an die anderen.');
    expect(screen.getByRole('dialog')).toHaveTextContent('Bist du allein, wird die WG gelöscht.');
    expect(screen.getByRole('dialog')).toHaveTextContent('unter „Ehemaliges Mitglied“');
  });
});

describe('Native App', () => {
  const stored = new Map<string, string>();
  const removed = () => native.deleteFile.mock.calls.map((call) => (call as unknown as [{ path: string }])[0].path);
  const exportFiles = () => [...native.files].filter((name) => /^wg-planer-daten-.*\.json$/.test(name));

  beforeEach(() => {
    stored.set('wg.token', 'geheim');
    native.files.clear();
    ['wg-planer-daten-2026-12-20.json', 'anderes.json'].forEach((name) => native.files.add(name));
    native.deleteFile.mockClear();
    native.writeFile.mockClear();
    native.share.mockClear();
    vi.doMock('../../lib/platform', () => ({ clientKind: () => 'native' }));
    vi.doMock('@capacitor/preferences', () => ({
      Preferences: {
        get: async ({ key }: { key: string }) => ({ value: stored.get(key) ?? null }),
        set: async () => {},
        remove: async ({ key }: { key: string }) => void stored.delete(key),
      },
    }));
    vi.resetModules();
  });
  afterEach(() => {
    vi.doUnmock('../../lib/platform');
    vi.doUnmock('@capacitor/preferences');
  });

  async function openNative(path: string, routes: Routes = {}) {
    const server = mockServer({ 'GET /api/account/export': json(data), ...routes });
    const { App } = await import('../../app/App');
    const { render } = await import('@testing-library/react');
    const userEvent = (await import('@testing-library/user-event')).default;
    window.history.replaceState(null, '', path);
    render(<App />);
    return { server, actor: userEvent.setup() };
  }

  async function saveFile() {
    const view = await openNative('/datenschutz');
    await view.actor.click(await screen.findByRole('button', { name: 'Meine Daten ansehen' }));
    await view.actor.click(await loaded());
    return view;
  }

  it('AK-D-1a teilt die Datei und lässt sie nach dem Teilen liegen; der alte Export ist vorher weg', async () => {
    await saveFile();
    await vi.waitFor(() => expect(native.share).toHaveBeenCalled());
    expect(native.share).toHaveBeenCalledWith({ title: 'wg-planer-daten-2026-12-26.json', files: ['file:///cache/daten.json'] });
    expect(removed()).toEqual(['wg-planer-daten-2026-12-20.json']);
    expect(exportFiles()).toEqual(['wg-planer-daten-2026-12-26.json']);
  });

  it('AK-D-1a abgebrochenes Teilen ist kein Fehler und entfernt die Datei', async () => {
    native.share.mockRejectedValueOnce(new Error('Share canceled'));
    await saveFile();
    await vi.waitFor(() => expect(exportFiles()).toEqual([]));
    expect(dialog().queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AK-D-1a meldet andere Fehler beim Teilen', async () => {
    native.share.mockRejectedValueOnce(new Error('kaputt'));
    await saveFile();
    expect(await dialog().findByRole('alert')).toHaveTextContent('ließ sich nicht speichern');
    expect(exportFiles()).toEqual(['wg-planer-daten-2026-12-26.json']);
  });

  it('AK-A-3a beim Abmelden sind alle Kopien weg, auch von früher', async () => {
    const { actor } = await openNative('/mehr', { 'POST /api/auth/logout': empty() });
    await actor.click(await screen.findByRole('button', { name: 'Abmelden' }));
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
    expect(exportFiles()).toEqual([]);
  });

  it('AK-D-2a sind nach dem Löschen Token und Auskunft weg, auch ohne Export in dieser Sitzung', async () => {
    const { actor, server } = await openNative('/datenschutz', { 'DELETE /api/account': empty() });
    await actor.click(await screen.findByRole('button', { name: 'Konto löschen' }));
    await actor.type(dialog().getByLabelText('Dein Passwort'), 'passwort123');
    server.routes['GET /api/auth/me'] = unauthorized;
    await actor.click(dialog().getByRole('button', { name: 'Konto endgültig löschen' }));
    expect(await screen.findByText('Dein Konto ist gelöscht.')).toBeInTheDocument();
    expect(stored.size).toBe(0);
    expect(exportFiles()).toEqual([]);
  });
});
