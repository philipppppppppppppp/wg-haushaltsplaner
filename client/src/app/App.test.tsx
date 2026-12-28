import { screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { setRequestCounts } from '../lib/counts';
import {
  empty, fail, json, mockServer, offline, overview, renderApp, unauthorized,
} from '../test-utils';
import { AREAS } from './areas';

const nav = () => screen.getByRole('navigation', { name: 'Hauptnavigation' });
const startHeading = () => screen.findByRole('heading', { name: 'Heute ist nichts fällig' });

describe('Angemeldet bleiben und abmelden (US-A-3)', () => {
  it('AK-A-3a bleibt mit gültiger Sitzung angemeldet', async () => {
    mockServer();
    renderApp('/anmelden');
    expect(await startHeading()).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
  });

  it('AK-A-3b beendet beim Abmelden die Sitzung und zeigt die Anmeldung', async () => {
    const server = mockServer({ 'POST /api/auth/logout': empty() });
    const { actor } = renderApp('/mehr');
    await actor.click(await screen.findByRole('button', { name: 'Abmelden' }));
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
    expect(server.sent('POST /api/auth/logout')[0]?.headers['X-WG-Client']).toBe('web');
    expect(screen.getByText('Abgemeldet.')).toBeInTheDocument();
  });

  it('AK-A-3b bleibt angemeldet und sagt es, wenn der Server beim Abmelden fehlt', async () => {
    mockServer({ 'POST /api/auth/logout': offline });
    const { actor } = renderApp('/mehr');
    await actor.click(await screen.findByRole('button', { name: 'Abmelden' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Keine Verbindung zum Server.');
    expect(screen.getByRole('heading', { name: 'Mehr' })).toBeInTheDocument();
  });

  it('AK-A-3c führt bei 401 zur Anmeldung', async () => {
    mockServer({ 'GET /api/overview': unauthorized });
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
    expect(screen.getByText(/Deine Anmeldung ist abgelaufen/)).toBeInTheDocument();
  });

  it('AK-A-3c zeigt ohne Sitzung für jeden Pfad die Anmeldung', async () => {
    mockServer({ 'GET /api/auth/me': unauthorized });
    renderApp('/mehr');
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/anmelden');
  });
});

describe('Umleitung, während „Zurück“ noch unterwegs ist (#70)', () => {
  /*
   * Schließt ein Spiel, geht sein Rahmen mit history.back() zurück. Das wirkt erst später: Leitet
   * die App inzwischen um, landet man danach wieder auf der alten Adresse.
   */
  function backAfterRedirect(target: string) {
    const replace = window.history.replaceState.bind(window.history);
    const race = { happened: false };
    vi.spyOn(window.history, 'replaceState').mockImplementation((state, unused, url) => {
      const before = [window.history.state, window.location.pathname] as const;
      replace(state, unused, url);
      if (url !== target || race.happened) return;
      race.happened = true;
      // Noch bevor React die neue Adresse gezeichnet hat.
      queueMicrotask(() => {
        replace(before[0], '', before[1]);
        window.dispatchEvent(new PopStateEvent('popstate', { state: before[0] }));
      });
    });
    return race;
  }

  it.each([
    ['die WG weg', fail(409, 'KEINE_WG', 'Du bist in keiner WG.'), '/onboarding'],
    ['die Sitzung abgelaufen', unauthorized, '/anmelden'],
  ])('bleibt nicht leer, wenn %s ist', async (_, answer, target) => {
    mockServer({ 'GET /api/overview': answer });
    const race = backAfterRedirect(target);
    renderApp('/mehr');
    await vi.waitFor(() => expect(race.happened).toBe(true));
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await vi.waitFor(() => expect(window.location.pathname).toBe(target));
    vi.restoreAllMocks();
  });
});

describe('Handy, Tablet, PC und Tastatur (US-M-1)', () => {
  it('AK-M-1a führt alle Bereiche in der Reihenfolge des Prototyps, die zusätzlichen markiert', () => {
    const visible = AREAS.filter((area) => area.placement !== 'sub');
    expect(visible.map((area) => area.label)).toEqual([
      'Mein Plan', 'WG-Plan', 'Kosten', 'Einkauf', 'Anwesenheit', 'Duelle', 'Tausch', 'Mehr',
    ]);
    expect(visible.filter((area) => area.placement === 'main')).toHaveLength(5);
  });

  it('AK-M-1a verlinkt nur gebaute Bereiche (keine toten Links)', async () => {
    mockServer();
    renderApp();
    await startHeading();
    const links = within(nav()).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      AREAS.filter((area) => area.load && area.placement !== 'sub').map((area) => area.path),
    );
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(within(screen.getByRole('banner')).getByText('WG Kastanie')).toBeInTheDocument();
  });

  it('AK-M-1c bietet einen Sprunglink und setzt nach dem Seitenwechsel den Fokus auf den Inhalt', async () => {
    mockServer();
    const { actor } = renderApp();
    await startHeading();
    await actor.tab();
    expect(screen.getByRole('link', { name: 'Zum Inhalt springen' })).toHaveFocus();
    await actor.tab();
    expect(within(nav()).getByRole('link', { name: 'Mein Plan' })).toHaveFocus();
    await actor.tab();
    await actor.tab();
    await actor.tab();
    await actor.tab();
    await actor.tab();
    await actor.tab();
    await actor.tab();
    await actor.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Mehr' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
    expect(document.title).toBe('Mehr – WG-Planer');
  });

  it('AK-M-1d zeigt beim Start den Ladezustand', () => {
    mockServer({ 'GET /api/auth/me': () => new Promise<Response>(() => {}) });
    renderApp();
    expect(screen.getByText('WG-Planer startet …').parentElement).toHaveAttribute('role', 'status');
  });

  it('AK-M-1d meldet einen fehlenden Server mit „Erneut versuchen“', async () => {
    const server = mockServer({ 'GET /api/auth/me': offline });
    const { actor } = renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent('Keine Verbindung zum Server.');
    server.routes['GET /api/auth/me'] = unauthorized;
    await actor.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
  });

  it('AK-M-1d behält beim Netzfehler die Eingaben', async () => {
    mockServer({ 'GET /api/auth/me': unauthorized, 'POST /api/auth/login': offline });
    const { actor } = renderApp();
    await actor.type(await screen.findByLabelText('E-Mail'), 'anna@wg.local');
    await actor.type(screen.getByLabelText('Passwort'), 'passwort123{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Keine Verbindung zum Server.');
    expect(screen.getByLabelText('Passwort')).toHaveValue('passwort123');
  });

  it('AK-M-1d lädt die Startseite nach einem Fehler neu', async () => {
    const server = mockServer({
      'GET /api/overview': fail(500, 'INTERNER_FEHLER', 'Da ist etwas schiefgelaufen.'),
    });
    const { actor } = renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent('Da ist etwas schiefgelaufen.');
    server.routes['GET /api/overview'] = json({
      ...overview,
      stats: { open: 3, overdue: 1, doneLast7Days: 0 },
      counts: { incomingSwaps: 1, incomingDuels: 1 },
    });
    await actor.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByRole('heading', { name: 'Eine Aufgabe ist überfällig' })).toBeInTheDocument();
    expect(screen.getByText(/Samstag, 26. Dezember/)).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: /Mein Plan\s*2\s*offene Anfragen/ })).toBeInTheDocument();
    setRequestCounts();
  });
});

describe('Darstellung (US-M-2)', () => {
  it('AK-M-2a speichert die Wahl aus „Mehr“ und folgt bei „System“ dem Gerät', async () => {
    mockServer();
    const { actor, unmount } = renderApp('/mehr');
    const group = await screen.findByRole('group', { name: 'Darstellung' });
    await actor.click(within(group).getByRole('button', { name: 'Dunkel' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('wg.theme')).toBe('dark');
    unmount();

    renderApp('/mehr');
    const again = await screen.findByRole('group', { name: 'Darstellung' });
    expect(within(again).getByRole('button', { name: 'Dunkel' })).toHaveAttribute('aria-pressed', 'true');
    await actor.click(within(again).getByRole('button', { name: 'System' }));
    expect(document.documentElement).not.toHaveAttribute('data-theme');
    expect(localStorage.getItem('wg.theme')).toBeNull();
  });

  it('AK-M-2a wechselt mit dem Knopf oben: System, Hell, Dunkel', async () => {
    mockServer();
    const { actor } = renderApp();
    await startHeading();
    await actor.click(screen.getByRole('button', { name: 'Darstellung: System, wechseln' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    await actor.click(screen.getByRole('button', { name: 'Darstellung: Hell, wechseln' }));
    expect(screen.getByRole('button', { name: 'Darstellung: Dunkel, wechseln' })).toBeInTheDocument();
    expect(screen.getByText('Darstellung: Dunkel')).toBeInTheDocument();
  });
});
