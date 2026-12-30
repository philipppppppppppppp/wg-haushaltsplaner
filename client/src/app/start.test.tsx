/* Schneller Start (#94): Was gleichzeitig angefordert wird und was nie doppelt oder fremd ist. */
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getOverview } from '../api/overview';
import { logout } from '../api/auth';
import { Loading } from '../components/States';
import { rememberSignedIn, wasSignedIn } from '../lib/traces';
import { empty, mockServer, renderApp, unauthorized } from '../test-utils';
import { PHOTOS, startEarly } from './start';

const photos = () =>
  [...document.head.querySelectorAll('link[rel="preload"]')].map(
    (link) => link.getAttribute('href'),
  );
const paths = (server: ReturnType<typeof mockServer>) => server.calls.map((call) => call.path);
const loggedOut = { 'GET /api/auth/me': unauthorized };

afterEach(() => document.head.replaceChildren());

describe('Vorab anfordern', () => {
  it('fragt die Anmeldung zuerst und mit Merker gleich die Daten der Seite', async () => {
    const server = mockServer({ 'GET /api/tasks': unauthorized });
    rememberSignedIn(true);
    startEarly('/wg-plan');
    expect(paths(server)).toEqual(['/api/auth/me', '/api/wg', '/api/overview', '/api/tasks']);
  });

  it('fragt ohne Merker nur die Anmeldung', () => {
    const server = mockServer();
    startEarly('/');
    expect(paths(server)).toEqual(['/api/auth/me']);
  });

  it('nutzt jede Antwort einmal: Die Startseite fragt nichts doppelt', async () => {
    const server = mockServer();
    rememberSignedIn(true);
    startEarly('/');
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Heute ist nichts fällig' })).toBeVisible();
    for (const key of ['GET /api/auth/me', 'GET /api/wg', 'GET /api/overview']) {
      expect(server.sent(key)).toHaveLength(1);
    }
    await getOverview();
    expect(server.sent('GET /api/overview')).toHaveLength(2);
  });

  it('meldet bei abgelaufener Sitzung nichts Zweites und entfernt den Merker', async () => {
    mockServer({ ...loggedOut, 'GET /api/wg': unauthorized, 'GET /api/overview': unauthorized });
    rememberSignedIn(true);
    startEarly('/');
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Willkommen zurück' })).toBeVisible();
    expect(screen.queryByText(/abgelaufen/)).not.toBeInTheDocument();
    expect(wasSignedIn()).toBe(false);
  });

  it('verwirft Vorabantworten nach einer eigenen Änderung', async () => {
    const server = mockServer({ 'POST /api/auth/logout': empty() });
    rememberSignedIn(true);
    startEarly('/');
    await logout();
    await getOverview();
    expect(server.sent('GET /api/overview')).toHaveLength(2);
  });
});

describe('Merker „zuletzt angemeldet“', () => {
  it('steht nach der Anmeldung und ist nach dem Abmelden weg', async () => {
    mockServer({ 'POST /api/auth/logout': empty() });
    const { actor } = renderApp('/mehr');
    await screen.findByRole('button', { name: 'Abmelden' });
    expect(wasSignedIn()).toBe(true);
    await actor.click(screen.getByRole('button', { name: 'Abmelden' }));
    await screen.findByRole('heading', { name: 'Willkommen zurück' });
    expect(wasSignedIn()).toBe(false);
  });
});

describe('Küchenfoto', () => {
  it.each([
    ['/', true, PHOTOS.hero.wide],
    ['/anmelden', false, PHOTOS.brand.wide],
    ['/registrieren', false, PHOTOS.brand.wide],
  ])('wird für %s früh angefordert', (path, signedIn, photo) => {
    mockServer();
    rememberSignedIn(signedIn);
    startEarly(path);
    expect(photos()).toEqual([photo]);
  });

  it.each([
    ['/', false],
    ['/kosten', true],
    ['/anmelden', true],
    ['/onboarding', false],
  ])('wird für %s (Merker: %s) nicht vorab geladen', (path, signedIn) => {
    mockServer({ 'GET /api/expenses': unauthorized, 'GET /api/expense-stats': unauthorized });
    rememberSignedIn(signedIn);
    startEarly(path);
    expect(photos()).toEqual([]);
  });

  it('nimmt auf schmalen Geräten die kleine Fassung', () => {
    mockServer();
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('480px') }));
    startEarly('/anmelden');
    expect(photos()).toEqual([PHOTOS.brand.narrow]);
  });

  it.each([
    ['plan.css', PHOTOS.hero],
    ['konto.css', PHOTOS.brand],
  ])('wählt wie %s', (file, photo) => {
    const css = readFileSync(`${import.meta.dirname}/../styles/${file}`, 'utf8');
    const name = (url: string) => url.slice(url.lastIndexOf('/') + 1);
    expect(css).toContain(`url('./fotos/${name(photo.wide)}')`);
    // Vom Kopf der Medienabfrage bis zur schließenden Klammer am Zeilenanfang.
    const head = `@media ${photo.narrowWhen} {`;
    const start = css.indexOf(head);
    expect(start).toBeGreaterThanOrEqual(0);
    const block = css.slice(start, css.indexOf('\n}', start));
    expect(block).toContain(`url('./fotos/${name(photo.narrow)}')`);
  });
});

describe('Schmaler Zuschnitt des Küchenfotos', () => {
  it('nimmt links denselben Anteil weg, auf den plan.css das Foto stellt', () => {
    const read = (path: string) => readFileSync(`${import.meta.dirname}/${path}`, 'utf8');
    const cut = /links = round\(0\.(\d+) \*/.exec(
      read('../../../docs/design/spiele/render/bildformat.py'),
    )?.[1];
    expect(cut).toBeDefined();
    expect(read('../styles/plan.css')).toContain(`background-position: ${cut}% 0;`);
  });
});

describe('Erstes Bild ohne JavaScript', () => {
  it('ist genau die Ladeanzeige, die React als Erstes zeichnet', () => {
    const html = readFileSync(`${import.meta.dirname}/../../index.html`, 'utf8');
    const root = new DOMParser().parseFromString(html, 'text/html').getElementById('root');
    const { container } = render(<Loading label="WG-Planer startet …" />);
    expect(root?.innerHTML.replace(/>\s+</g, '><').trim()).toBe(container.innerHTML);
  });
});
