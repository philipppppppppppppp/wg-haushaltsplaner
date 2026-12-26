import { screen } from '@testing-library/react';
import {
  empty, fail, json, meInWg, meWithoutWg, mockServer, renderApp, unauthorized, wg,
} from '../../test-utils';

const withoutWg = () => mockServer({ 'GET /api/auth/me': json(meWithoutWg) });
const codeField = () => screen.findByLabelText('Einladungscode');

describe('WG gründen oder beitreten (US-A-4)', () => {
  it('AK-A-4a gründet eine WG, zeigt den Code mit „Kopieren“ und führt dann in die App', async () => {
    const server = withoutWg();
    server.routes['POST /api/wg'] = () => {
      server.routes['GET /api/auth/me'] = json(meInWg);
      return Response.json(wg, { status: 201 });
    };
    const { actor } = renderApp();
    await actor.type(await screen.findByLabelText('Name der WG'), ' WG Kastanie ');
    await actor.click(screen.getByRole('button', { name: 'WG gründen' }));
    const title = await screen.findByRole('heading', { name: 'WG Kastanie ist bereit' });
    expect(title).toHaveFocus();
    expect(server.sent('POST /api/wg')[0]?.body).toEqual({ name: 'WG Kastanie' });
    expect(screen.getByText('KASTANIE-7K2QXM')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Code kopieren' }));
    expect(await navigator.clipboard.readText()).toBe('KASTANIE-7K2QXM');
    expect(screen.getByText('Einladungscode kopiert.')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Los geht’s' }));
    expect(await screen.findByRole('heading', { name: 'Heute ist nichts fällig' })).toBeInTheDocument();
  });

  it('AK-A-4a nennt den Code, wenn das Kopieren nicht geht, und teilt mit einem Tap', async () => {
    const share = vi.fn().mockRejectedValue(new Error('abgebrochen'));
    mockServer();
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const { actor } = renderApp();
    await actor.click(await screen.findByRole('button', { name: 'Code teilen' }));
    expect(share).toHaveBeenCalledWith({ text: expect.stringContaining('KASTANIE-7K2QXM') });
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('verboten'));
    await actor.click(screen.getByRole('button', { name: 'Code kopieren' }));
    expect(screen.getByText(/Kopieren ging nicht.*KASTANIE-7K2QXM/)).toBeInTheDocument();
    Reflect.deleteProperty(navigator, 'share');
  });

  it('AK-A-4a verlangt für die neue WG einen Namen mit höchstens 40 Zeichen', async () => {
    const server = withoutWg();
    const { actor } = renderApp();
    const name = await screen.findByLabelText('Name der WG');
    expect(name).toHaveAttribute('maxlength', '40');
    await actor.click(screen.getByRole('button', { name: 'WG gründen' }));
    expect(name).toHaveAccessibleDescription(/Gib eurer WG einen Namen/);
    expect(name).toHaveFocus();
    expect(server.sent('POST /api/wg')).toHaveLength(0);
  });

  it('AK-A-4c tritt mit Code bei, Groß/Klein und Leerzeichen am Rand egal', async () => {
    const server = withoutWg();
    server.routes['POST /api/wg/join'] = () => {
      server.routes['GET /api/auth/me'] = json(meInWg);
      return Response.json(wg);
    };
    const { actor } = renderApp();
    await actor.type(await codeField(), '  kastanie-7k2qxm {Enter}');
    expect(await screen.findByText('Willkommen in der WG Kastanie!')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Heute ist nichts fällig' })).toBeInTheDocument();
    expect(server.sent('POST /api/wg/join')[0]?.body).toEqual({ code: 'KASTANIE-7K2QXM' });
  });

  it.each([
    ['AK-A-4d unbekannter Code', 404, 'CODE_UNBEKANNT', 'Diesen Einladungscode kennen wir nicht.'],
    ['AK-A-4d zu viele Fehlversuche', 429, 'ZU_VIELE_VERSUCHE', 'Zu viele Versuche. Bitte versuche es in 15 Minuten erneut.'],
    ['AK-A-4e schon in einer WG', 409, 'BEREITS_IN_WG', 'Du bist schon in einer WG. Verlasse sie zuerst.'],
  ] as const)('%s: Meldung des Servers, Eingabe bleibt', async (_ak, status, code, message) => {
    const server = withoutWg();
    server.routes['POST /api/wg/join'] = fail(status, code, message);
    const { actor } = renderApp();
    await actor.type(await codeField(), 'WG-222222{Enter}');
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText('Einladungscode')).toHaveValue('WG-222222');
  });

  it('AK-A-4d verlangt einen Code', async () => {
    withoutWg();
    const { actor } = renderApp();
    await codeField();
    await actor.click(screen.getByRole('button', { name: 'Beitreten' }));
    expect(screen.getByLabelText('Einladungscode')).toHaveAccessibleDescription(/Gib den Einladungscode ein/);
  });

  it('AK-A-4e meldet 409 auch beim Gründen', async () => {
    const server = withoutWg();
    server.routes['POST /api/wg'] = fail(409, 'BEREITS_IN_WG', 'Du bist schon in einer WG.');
    const { actor } = renderApp();
    await actor.type(await screen.findByLabelText('Name der WG'), 'Neu{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Du bist schon in einer WG.');
  });

  it('AK-A-4f führt bei 409 KEINE_WG aus der App ins Onboarding', async () => {
    mockServer({
      'GET /api/overview': fail(409, 'KEINE_WG', 'Gründe zuerst eine WG oder tritt mit einem Code bei.'),
    });
    renderApp();
    expect(await screen.findByRole('heading', { name: 'Hallo Anna! Wo wohnst du?' })).toBeInTheDocument();
  });

  it('erlaubt das Abmelden aus dem Onboarding', async () => {
    const server = withoutWg();
    server.routes['POST /api/auth/logout'] = empty();
    const { actor } = renderApp();
    await actor.click(await screen.findByRole('button', { name: 'Abmelden' }));
    server.routes['GET /api/auth/me'] = unauthorized;
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeInTheDocument();
  });
});
