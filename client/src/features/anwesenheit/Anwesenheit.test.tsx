import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { formatRange } from '../../lib/format';
import type { Absence, AbsenceList } from '../../api/types';
import { ben, carla, fullWg, TODAY, withOwnRole } from '../../test-fixtures';
import { fail, json, meInWg, mockServer, offline, overview, renderApp, type Routes } from '../../test-utils';
import { nextWeek, thisWeekend } from './dates';

const absence = (values: Partial<Absence> = {}): Absence => ({
  id: 81,
  person: ben,
  from: '2026-12-25',
  to: '2026-12-28',
  reason: 'Urlaub',
  canDelete: true,
  ...values,
});
const later = absence({ id: 82, person: carla, from: '2027-01-02', to: '2027-01-03', reason: 'Heimfahrt', canDelete: false });
const list = (absences: Absence[] = [absence(), later]): AbsenceList => ({ today: TODAY, absences });

const member = json({ ...meInWg, wg: { id: 1, role: 'member' } });
const created = (reassignedCount: number) => json({ absence: absence(), reassignedCount }, 201);
const dialog = () => within(screen.getByRole('dialog'));
const text = (element: HTMLElement) => element.textContent!.replace(/\s+/g, ' ');

async function open(routes: Routes = {}) {
  const server = mockServer({
    'GET /api/wg': json(fullWg([2])),
    'GET /api/absences': json(list()),
    ...routes,
  });
  const view = renderApp('/anwesenheit');
  await screen.findByRole('table');
  return { server, ...view };
}

async function openDialog(routes: Routes = {}) {
  const view = await open(routes);
  await view.actor.click(screen.getByRole('button', { name: 'Abwesenheit eintragen' }));
  return view;
}

async function setDate(actor: Awaited<ReturnType<typeof open>>['actor'], label: string, value: string) {
  const field = dialog().getByLabelText(label);
  await actor.clear(field);
  if (value) await actor.type(field, value);
}

describe('Schnellwahl', () => {
  it.each([
    ['2026-12-26', '2026-12-26', '2026-12-27'], // Samstag
    ['2026-12-27', '2026-12-27', '2026-12-27'], // Sonntag
    ['2026-12-28', '2027-01-02', '2027-01-03'], // Montag
    ['2027-01-01', '2027-01-02', '2027-01-03'], // Freitag
  ])('AK-F7-1a „Dieses Wochenende“ ab %s', (today, from, to) => {
    expect(thisWeekend(today)).toEqual({ from, to });
  });

  it.each([
    ['2026-12-27', '2026-12-28', '2027-01-03'],
    ['2026-12-28', '2027-01-04', '2027-01-10'],
    ['2026-12-31', '2027-01-04', '2027-01-10'],
  ])('AK-F7-1a „Nächste Woche“ ab %s', (today, from, to) => {
    expect(nextWeek(today)).toEqual({ from, to });
  });
});

describe('Übersicht und Liste (US-F7-1)', () => {
  it('AK-F7-1a zeigt am Knopf kurz „Eintragen“ und nennt ihn vollständig', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Abwesenheit eintragen' })).toHaveTextContent(/^Eintragen$/);
  });

  it('AK-F7-1d zeigt 21 Tage ab heute je Mitglied, „weg“ gestreift und als Text', async () => {
    await open();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(22);
    expect(within(table).getAllByRole('columnheader')[1]).toHaveTextContent('Sa, 26. Dezember');
    const row = within(table).getByRole('row', { name: /Ben/ });
    const away = within(row).getAllByRole('cell', { name: /weg: Urlaub/ });
    expect(away).toHaveLength(3); // 26. bis 28.
    expect(away[0]).toHaveClass('wg-day--away', 'is-today');
    expect(within(row).getAllByRole('cell', { name: 'da' })).toHaveLength(18);
    expect(screen.getByRole('region', { name: 'Anwesenheit der nächsten 3 Wochen' })).toHaveAttribute('tabindex', '0');
  });

  it('AK-F7-1d listet laufende und künftige Abwesenheiten mit Person, Grund und Zeitraum', async () => {
    await open();
    const [first, second] = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(text(first!)).toContain('BenUrlaub, Fr., 25.12. bis Mo., 28.12.läuft gerade');
    expect(text(second!)).toContain('CarlaHeimfahrt, Sa., 02.01.2027 bis So., 03.01.2027beginnt in 7 Tagen');
  });

  it('AK-F7-1d sagt bei leerer Liste, was man tun kann', async () => {
    await open({ 'GET /api/absences': json(list([])) });
    expect(screen.getByRole('heading', { name: 'Alle sind da' })).toBeInTheDocument();
  });

  it('AK-M-1d zeigt bei einem Ausfall „Erneut versuchen“ und lädt dann', async () => {
    const server = mockServer({ 'GET /api/wg': json(fullWg()), 'GET /api/absences': offline });
    const { actor } = renderApp('/anwesenheit');
    expect(await screen.findByRole('alert')).toHaveTextContent('Keine Verbindung zum Server');
    server.routes['GET /api/absences'] = json(list());
    await actor.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

describe('Eintragen (US-F7-1, US-F7-2)', () => {
  it('AK-F7-1a sendet Zeitraum und Grund und zeigt die neue Liste', async () => {
    const { actor, server } = await openDialog({
      'GET /api/auth/me': member,
      'GET /api/wg': json(withOwnRole(fullWg(), 'member')),
      'POST /api/absences': created(0),
    });
    expect(dialog().queryByLabelText('Wer?')).not.toBeInTheDocument();
    await actor.click(dialog().getByRole('button', { name: 'Nächste Woche' }));
    expect(dialog().getByLabelText('Von')).toHaveValue('2026-12-28');
    expect(dialog().getByLabelText('Bis')).toHaveValue('2027-01-03');
    await actor.click(dialog().getByRole('button', { name: 'Urlaub' }));
    await actor.click(dialog().getByRole('button', { name: 'Eintragen' }));
    expect(await screen.findByText('Eingetragen. Keine Aufgabe musste neu verteilt werden.')).toBeInTheDocument();
    expect(server.sent('POST /api/absences')[0]?.body).toEqual({ from: '2026-12-28', to: '2027-01-03', reason: 'Urlaub' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(server.sent('GET /api/absences').length).toBeGreaterThan(1);
  });

  it('AK-F7-1b Admins wählen die Person, vorbelegt mit sich selbst', async () => {
    const { actor, server } = await openDialog({ 'POST /api/absences': created(1) });
    const who = dialog().getByLabelText('Wer?');
    expect(who).toHaveDisplayValue('Anna (du)');
    await actor.selectOptions(who, 'Ben');
    await actor.click(dialog().getByRole('button', { name: 'Eintragen' }));
    expect(await screen.findByText('Eingetragen. Eine Aufgabe wurde neu verteilt.')).toBeInTheDocument();
    expect(server.sent('POST /api/absences')[0]?.body).toEqual({ userId: 2, from: TODAY, to: TODAY });
  });

  it('AK-F7-2a nennt die Zahl der verteilten Aufgaben', async () => {
    const { actor, server } = await openDialog({ 'POST /api/absences': created(3) });
    await actor.click(dialog().getByRole('button', { name: 'Eintragen' }));
    expect(await screen.findByText('Eingetragen. 3 Aufgaben wurden neu verteilt.')).toBeInTheDocument();
    expect(server.sent('POST /api/absences')[0]?.body).toEqual({ from: TODAY, to: TODAY });
  });

  it.each([
    ['Bis vor Von', '2026-12-30', '2026-12-29', /„Bis“ liegt vor „Von“/],
    ['mehr als 366 Tage', '2026-12-26', '2027-12-27', /Höchstens 366 Tage/],
    ['Ende schon vorbei', '2026-12-01', '2026-12-25', /schon vorbei/],
    ['ohne Ende', '2026-12-26', '', /letzten Tag/],
  ])('AK-F7-1a meldet am Feld: %s, und sendet nichts', async (_, from, to, message) => {
    const { actor, server } = await openDialog();
    await setDate(actor, 'Von', from);
    await setDate(actor, 'Bis', to);
    await actor.click(dialog().getByRole('button', { name: 'Eintragen' }));
    expect(dialog().getByLabelText('Bis')).toHaveAccessibleDescription(message);
    expect(dialog().getByLabelText('Bis')).toHaveFocus();
    expect(server.sent('POST /api/absences')).toHaveLength(0);
  });

  it('AK-F7-1a 366 Tage sind noch erlaubt', async () => {
    const { actor, server } = await openDialog({ 'POST /api/absences': created(0) });
    await setDate(actor, 'Bis', '2027-12-26');
    await actor.click(dialog().getByRole('button', { name: 'Eintragen' }));
    await screen.findByText(/Eingetragen\./);
    expect(server.sent('POST /api/absences')).toHaveLength(1);
  });

  it('AK-F7-1a zeigt die Meldung des Servers am Feld', async () => {
    const { actor } = await openDialog({
      'POST /api/absences': fail(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe die Eingaben.', { from: 'Kein gültiges Datum.' }),
    });
    await actor.click(dialog().getByRole('button', { name: 'Eintragen' }));
    expect(await dialog().findByText('Kein gültiges Datum.')).toBeInTheDocument();
  });

  it('AK-M-1c schließt mit Escape und gibt den Fokus zurück', async () => {
    const { actor } = await openDialog();
    await actor.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abwesenheit eintragen' })).toHaveFocus();
  });
});

describe('Rolle und Mitglieder, die sich inzwischen geändert haben', () => {
  it('AK-F7-1b zeigt „Wer?“, sobald die geladene WG mich als Admin zeigt', async () => {
    await openDialog({ 'GET /api/auth/me': member });
    expect(await dialog().findByLabelText('Wer?')).toBeInTheDocument();
  });

  it('AK-F7-1b markiert jemanden, der gerade ging, und behält die Eingaben', async () => {
    const { actor, server } = await openDialog({
      'POST /api/absences': fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht (mehr). Lade die Seite neu.'),
    });
    await actor.selectOptions(dialog().getByLabelText('Wer?'), 'Ben');
    await setDate(actor, 'Bis', '2026-12-30');
    await actor.type(dialog().getByLabelText('Grund (freiwillig)'), 'Messe');
    const left = fullWg();
    server.routes['GET /api/wg'] = json({ ...left, members: left.members.filter(({ name }) => name !== 'Ben') });
    await actor.click(dialog().getByRole('button', { name: 'Eintragen' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('Diese Person ist nicht mehr in der WG. Wähle neu.');
    const who = dialog().getByLabelText('Wer?');
    await vi.waitFor(() => expect(who).toHaveDisplayValue('Ben (nicht mehr verfügbar)'));
    expect(dialog().getByLabelText('Bis')).toHaveValue('2026-12-30');
    expect(dialog().getByLabelText('Grund (freiwillig)')).toHaveValue('Messe');
  });

  it('AK-F7-1a begrenzt die Datumsfelder, „Bis“ frühestens heute', async () => {
    const { actor } = await openDialog();
    const from = dialog().getByLabelText('Von');
    const to = dialog().getByLabelText('Bis');
    expect(from).toHaveAttribute('min', '2000-01-01');
    expect(from).toHaveAttribute('max', '2099-12-31');
    expect(to).toHaveAttribute('max', '2099-12-31');
    await setDate(actor, 'Von', '2026-12-01');
    expect(to).toHaveAttribute('min', TODAY);
  });
});

describe('Zeitraum mit Jahr', () => {
  it.each([
    ['2026-12-28', '2026-12-30', 'Mo., 28.12. bis Mi., 30.12.'],
    ['2026-12-28', '2027-12-28', 'Mo., 28.12.2026 bis Di., 28.12.2027'],
    ['2026-12-28', '2027-01-03', 'Mo., 28.12.2026 bis So., 03.01.2027'],
    ['2027-01-02', '2027-01-02', 'Sa., 02.01.2027'],
  ])('AK-F7-1d %s bis %s', (from, to, expected) => {
    expect(formatRange(from, to, TODAY)).toBe(expected);
  });
});

describe('Löschen (AK-F7-1c)', () => {
  const button = () => screen.getByRole('button', { name: /^Abwesenheit von Ben löschen/ });

  it('AK-F7-1c zeigt den Knopf nur, wo man löschen darf', async () => {
    await open();
    expect(button()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /von Carla löschen/ })).not.toBeInTheDocument();
  });

  it('AK-F7-1c löscht erst nach Nachfrage und bietet „Rückgängig“ an', async () => {
    const { actor, server } = await open({
      'DELETE /api/absences/81': json({ undoUntil: '2026-12-26T12:10:00.000Z' }),
      'POST /api/absences/81/restore': json(absence()),
    });
    await actor.click(button());
    expect(dialog().getByRole('button', { name: 'Abbrechen' })).toHaveFocus();
    expect(server.sent('DELETE /api/absences/81')).toHaveLength(0);
    server.routes['GET /api/absences'] = json(list([later]));
    await actor.click(dialog().getByRole('button', { name: 'Löschen' }));
    expect(await screen.findByText('Abwesenheit gelöscht.')).toBeInTheDocument();
    await actor.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(server.sent('POST /api/absences/81/restore')).toHaveLength(1);
  });

  it('AK-F7-1c „Abbrechen“ löscht nichts', async () => {
    const { actor, server } = await open();
    await actor.click(button());
    await actor.click(dialog().getByRole('button', { name: 'Abbrechen' }));
    expect(server.sent('DELETE /api/absences/81')).toHaveLength(0);
  });

  it('AK-F7-1c ist sie schon weg, sagt es die Meldung', async () => {
    const { actor } = await open({
      'DELETE /api/absences/81': fail(404, 'NICHT_GEFUNDEN', 'Diese Abwesenheit gibt es nicht mehr.'),
    });
    await actor.click(button());
    await actor.click(dialog().getByRole('button', { name: 'Löschen' }));
    expect(await screen.findByText(/gibt es nicht mehr\. Die Ansicht wurde neu geladen\./)).toBeInTheDocument();
  });

  it('AK-F7-1c bleibt bei einem Fehler im Dialog', async () => {
    const { actor } = await open({ 'DELETE /api/absences/81': offline });
    await actor.click(button());
    await actor.click(dialog().getByRole('button', { name: 'Löschen' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent('Keine Verbindung');
  });
});

describe('Mein Plan: „Wer ist weg?“', () => {
  it('AK-F7-1a zeigt Abwesende mit Grund und Zeitraum und führt zur Anwesenheit', async () => {
    mockServer({ 'GET /api/overview': json({ ...overview, absences: [absence(), later] }) });
    renderApp('/');
    const heading = await screen.findByRole('heading', { name: 'Wer ist weg?' });
    const section = heading.closest('section')!;
    expect(text(section)).toContain('Ben, Urlaubgerade weg, Fr., 25.12. bis Mo., 28.12.');
    expect(text(section)).toContain('Carla, HeimfahrtSa., 02.01.2027 bis So., 03.01.2027');
    expect(within(section).getByRole('link', { name: 'Anwesenheit' })).toHaveAttribute('href', '/anwesenheit');
  });
});
