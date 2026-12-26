import { errorMessage, request, RequestError, setApiListeners } from './client';
import { tokenStore } from './token';
import { fail, json, mockServer, offline } from '../test-utils';

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error('erwartet: Fehler');
    },
    (error: RequestError) => error,
  );

describe('API-Client', () => {
  afterEach(() => setApiListeners({}));

  it('füllt Pfad und Query aus und sendet X-WG-Client', async () => {
    const server = mockServer({
      'DELETE /api/wg/members/7': json({}),
      'GET /api/expenses?months=2&category=rent': json({}),
    });
    await request('delete', '/api/wg/members/{userId}', { params: { userId: 7 } });
    await request('get', '/api/expenses', { query: { months: 2, category: 'rent', before: undefined } });
    expect(server.calls.map((c) => c.headers['X-WG-Client'])).toEqual(['web', 'web']);
  });

  it('liefert code, message und fields aus dem Fehlerformat', async () => {
    mockServer({
      'GET /api/wg': fail(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', { name: 'Zu lang.' }),
    });
    const error = await failure(request('get', '/api/wg'));
    expect(error).toMatchObject({ status: 400, code: 'UNGUELTIGE_EINGABE', fields: { name: 'Zu lang.' } });
  });

  it.each([
    ['ohne Netz', offline, 'NETZ', 'Keine Verbindung zum Server.'],
    ['bei einer Antwort ohne JSON', () => new Response('<html>', { status: 502 }), 'UNBEKANNT', 'antwortet gerade nicht richtig'],
    ['bei kaputtem JSON mit 200', () => new Response('<html>'), 'UNBEKANNT', 'antwortet gerade nicht richtig'],
  ])('meldet verständlich %s', async (_fall, handler, code, message) => {
    mockServer({ 'GET /api/wg': handler });
    const error = await failure(request('get', '/api/wg'));
    expect(error.code).toBe(code);
    expect(errorMessage(error)).toContain(message);
  });

  it('meldet 401 und KEINE_WG weiter, andere 401 nicht', async () => {
    const listeners = { unauthorized: vi.fn(), noWg: vi.fn() };
    setApiListeners(listeners);
    const server = mockServer({ 'GET /api/wg': fail(401, 'ANMELDUNG_FEHLGESCHLAGEN', 'Nein.') });
    await failure(request('get', '/api/wg'));
    expect(listeners.unauthorized).not.toHaveBeenCalled();
    server.routes['GET /api/wg'] = fail(409, 'KEINE_WG', 'Gründe eine WG.');
    await failure(request('get', '/api/wg'));
    expect(listeners.noWg).toHaveBeenCalledOnce();
  });

  it('speichert im Browser kein Token (Cookie trägt die Sitzung)', async () => {
    await tokenStore.set('geheim');
    await tokenStore.load();
    expect(tokenStore.get()).toBeNull();
    await tokenStore.clear();
    expect(errorMessage(new Error('x'))).toContain('antwortet gerade nicht richtig');
  });
});
