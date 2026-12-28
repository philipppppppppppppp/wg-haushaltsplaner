import { screen } from '@testing-library/react';
import {
  fail, json, meInWg, meWithoutWg, mockServer, renderApp, session, unauthorized,
} from '../../test-utils';

type Actor = ReturnType<typeof renderApp>['actor'];
type Server = ReturnType<typeof mockServer>;

const heading = (name: string | RegExp) => screen.findByRole('heading', { name });

/** Nach Erfolg antwortet /me angemeldet. */
function signsIn(server: Server, key: string, me = meWithoutWg) {
  server.routes[key] = () => {
    server.routes['GET /api/auth/me'] = json(me);
    return Response.json(session, { status: key.endsWith('register') ? 201 : 200 });
  };
}

async function fillRegister(actor: Actor, values: { name?: string; email?: string; password?: string }) {
  await heading('Konto anlegen');
  for (const [label, value] of [['Name', values.name], ['E-Mail', values.email], ['Passwort', values.password]] as const) {
    if (value) await actor.type(screen.getByLabelText(label), value);
  }
  await actor.click(screen.getByRole('button', { name: 'Konto anlegen' }));
}

const valid = { name: 'Anna', email: 'anna@wg.local', password: 'ein-langes-passwort' };

async function fillLogin(actor: Actor, password = 'passwort123') {
  await heading('Willkommen zurück');
  await actor.type(screen.getByLabelText('E-Mail'), 'anna@wg.local');
  await actor.type(screen.getByLabelText('Passwort'), `${password}{Enter}`);
}

describe('Konto anlegen und anmelden (US-A-1)', () => {
  it('AK-A-1a legt ein Konto an, meldet an und führt ins Onboarding', async () => {
    const server = mockServer({ 'GET /api/auth/me': unauthorized });
    signsIn(server, 'POST /api/auth/register');
    const { actor } = renderApp('/registrieren');
    await fillRegister(actor, { ...valid, name: '  Anna  ' });
    expect(await heading('Hallo Anna! Wo wohnst du?')).toBeInTheDocument();
    const [call] = server.sent('POST /api/auth/register');
    expect(call?.body).toEqual(valid);
    expect(call?.headers['X-WG-Client']).toBe('web');
    expect(call?.headers.Authorization).toBeUndefined();
  });

  it('AK-A-1b zeigt ungültige Angaben am Feld und sendet nichts', async () => {
    const server = mockServer({ 'GET /api/auth/me': unauthorized });
    const { actor } = renderApp('/registrieren');
    await fillRegister(actor, { email: 'anna', password: 'kurz' });
    const name = screen.getByLabelText('Name');
    expect(name).toHaveAccessibleDescription('Bitte gib deinen Namen ein.');
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveFocus();
    expect(screen.getByLabelText('E-Mail')).toHaveAccessibleDescription(/gültige E-Mail-Adresse/);
    expect(screen.getByLabelText('Passwort')).toHaveAccessibleDescription(/mindestens 8 Zeichen/);
    expect(screen.getByLabelText('E-Mail')).toHaveValue('anna');
    expect(server.sent('POST /api/auth/register')).toHaveLength(0);
  });

  it('AK-A-1b zeigt die Feldmeldungen des Servers (400)', async () => {
    mockServer({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/register': fail(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', {
        password: 'Dieses Passwort ist zu häufig. Wähle ein anderes.',
      }),
    });
    const { actor } = renderApp('/registrieren');
    await fillRegister(actor, valid);
    expect(await screen.findByText('Dieses Passwort ist zu häufig. Wähle ein anderes.')).toBeInTheDocument();
    expect(screen.getByLabelText('Passwort')).toHaveFocus();
  });

  it('AK-A-1c meldet eine vergebene E-Mail am Feld', async () => {
    mockServer({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/register': fail(409, 'EMAIL_VERGEBEN', 'Für diese E-Mail gibt es schon ein Konto.'),
    });
    const { actor } = renderApp('/registrieren');
    await fillRegister(actor, valid);
    expect(await screen.findByText('Für diese E-Mail gibt es schon ein Konto.')).toBeInTheDocument();
    expect(screen.getByLabelText('E-Mail')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Name')).toHaveValue('Anna');
  });

  it('AK-A-1d meldet an und zeigt die Startseite, ohne WG das Onboarding', async () => {
    const server = mockServer({ 'GET /api/auth/me': unauthorized });
    signsIn(server, 'POST /api/auth/login', meInWg);
    const { actor } = renderApp();
    await fillLogin(actor);
    expect(await heading('Heute ist nichts fällig')).toBeInTheDocument();
  });

  it('AK-A-1e zeigt bei falschen Zugangsdaten die Meldung des Servers, Eingaben bleiben', async () => {
    mockServer({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/login': fail(401, 'ANMELDUNG_FEHLGESCHLAGEN', 'E-Mail oder Passwort stimmt nicht.'),
    });
    const { actor } = renderApp();
    await fillLogin(actor, 'falsch-falsch');
    expect(await screen.findByRole('alert')).toHaveTextContent('E-Mail oder Passwort stimmt nicht.');
    expect(screen.getByLabelText('E-Mail')).toHaveValue('anna@wg.local');
    expect(screen.queryByText(/abgelaufen/)).not.toBeInTheDocument();
  });

  it('AK-A-1e prüft leere Felder, bevor etwas gesendet wird', async () => {
    const server = mockServer({ 'GET /api/auth/me': unauthorized });
    const { actor } = renderApp();
    await heading('Willkommen zurück');
    await actor.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(screen.getByLabelText('Passwort')).toHaveAccessibleDescription('Bitte gib dein Passwort ein.');
    expect(server.sent('POST /api/auth/login')).toHaveLength(0);
  });

  it('AK-A-1f sagt bei zu vielen Versuchen, wann es wieder geht (429)', async () => {
    const message = 'Zu viele Versuche. Bitte versuche es in 12 Minuten erneut.';
    mockServer({
      'GET /api/auth/me': unauthorized,
      'POST /api/auth/login': fail(429, 'ZU_VIELE_VERSUCHE', message),
    });
    const { actor } = renderApp();
    await fillLogin(actor);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('wechselt zwischen Anmelden und Konto anlegen, ohne alte Fehler', async () => {
    mockServer({ 'GET /api/auth/me': unauthorized });
    const { actor } = renderApp();
    await heading('Willkommen zurück');
    await actor.click(screen.getByRole('button', { name: 'Anmelden' }));
    await actor.click(screen.getByRole('link', { name: 'Neu hier? Konto anlegen' }));
    expect(await heading('Konto anlegen')).toBeInTheDocument();
    expect(screen.getByLabelText('E-Mail')).not.toHaveAttribute('aria-invalid');
    expect(document.title).toBe('Konto anlegen – WG-Planer');
  });
});

describe('Apple und Google (US-A-2)', () => {
  it('AK-A-2a zeigt keine Knöpfe ohne eingerichtete Anbieter', async () => {
    const server = mockServer({ 'GET /api/auth/me': unauthorized });
    renderApp();
    await heading('Willkommen zurück');
    await vi.waitFor(() => expect(server.sent('GET /api/auth/providers')).toHaveLength(1));
    expect(screen.queryByRole('button', { name: /Mit (Apple|Google)/ })).not.toBeInTheDocument();
  });

  it('AK-A-2a zeigt nur den Knopf des eingerichteten Anbieters', async () => {
    mockServer({
      'GET /api/auth/me': unauthorized,
      'GET /api/auth/providers': json({ google: { clientId: 'beispiel' }, apple: null }),
    });
    const { actor } = renderApp();
    const google = await screen.findByRole('button', { name: 'Mit Google anmelden' });
    expect(screen.queryByRole('button', { name: /Apple/ })).not.toBeInTheDocument();
    await actor.click(google);
    expect(screen.getByRole('alert')).toHaveTextContent('noch nicht eingebaut');
  });
});
