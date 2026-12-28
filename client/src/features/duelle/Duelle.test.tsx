import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DuelList, Overview } from '../../api/types';
import { setRequestCounts } from '../../lib/counts';
import {
  anna,
  ben,
  carla,
  duel,
  duelList,
  finishedDuel,
  fullWg,
  kitchen,
  planOverview,
  swapList,
  taskList,
} from '../../test-fixtures';
import { fail, json, mockServer, renderApp, wg, type Routes } from '../../test-utils';

const outgoing = duel({
  id: 42,
  challenger: anna,
  opponent: carla,
  challengerStake: { id: 12, title: 'Müll rausbringen', dueDate: '2026-12-26' },
});
const lists: DuelList = duelList({
  incoming: [duel()],
  outgoing: [outgoing],
  history: [
    finishedDuel(),
    duel({
      id: 39,
      status: 'declined',
      resolvedAt: '2026-12-22T09:00:00.000Z',
    }),
  ],
});
const counts = { incomingSwaps: 0, incomingDuels: 1 };
const overview: Overview = planOverview({ counts, incomingDuels: [duel()] });
const nav = () => screen.getByRole('navigation', { name: 'Hauptnavigation' });

function server(routes: Routes = {}) {
  setRequestCounts();
  return mockServer({
    'GET /api/wg': json(fullWg()),
    'GET /api/tasks': json(taskList()),
    'GET /api/duels': json(lists),
    'GET /api/overview': json(overview),
    ...routes,
  });
}

async function open(routes: Routes = {}) {
  const mock = server(routes);
  const view = renderApp('/duelle');
  await screen.findByRole('heading', { name: 'Verlauf' });
  return { server: mock, ...view };
}

type View = Awaited<ReturnType<typeof open>>;
const dialog = () => within(screen.getByRole('dialog'));

async function challengeDialog(routes: Routes = {}) {
  const view = await open(routes);
  await view.actor.click(screen.getByRole('button', { name: 'Herausfordern' }));
  await screen.findByLabelText('Gegen wen?');
  await view.actor.click(dialog().getByRole('radio', { name: 'Schere, Stein, Papier' }));
  return view;
}

async function playDialog(routes: Routes = {}) {
  const view = await open(routes);
  await view.actor.click(screen.getByRole('button', { name: /^Spielen gegen Ben/ }));
  await screen.findByLabelText('Dein Einsatz');
  return view;
}

async function chooseMoves(actor: View['actor'], ...moves: string[]) {
  for (const [index, move] of moves.entries()) {
    const round = dialog().getByRole('group', { name: `Runde ${index + 1}` });
    await actor.click(within(round).getByRole('radio', { name: move }));
  }
}

/** Gewählte Züge, ohne die Spielauswahl. */
const moveChoices = () =>
  dialog()
    .getAllByRole('radio', { checked: true })
    .filter((radio) => radio.getAttribute('name') !== 'game');

const options = (label: string) => within(dialog().getByLabelText(label)).getAllByRole('option');

describe('Herausfordern (US-F3-1)', () => {
  it('#57 setzt den Fokus nach dem Laden auf „Gegen wen?“', async () => {
    const { actor } = await open();
    await actor.click(screen.getByRole('button', { name: 'Herausfordern' }));
    await screen.findByLabelText('Gegen wen?');
    await vi.waitFor(() => expect(dialog().getByLabelText('Gegen wen?')).toHaveFocus());
  });

  it('AK-F3-1a sendet Gegner, Einsatz und drei Züge', async () => {
    const { actor, server: mock } = await challengeDialog({
      'POST /api/duels': json(outgoing, 201),
    });
    await actor.selectOptions(dialog().getByLabelText('Gegen wen?'), 'Carla');
    await chooseMoves(actor, 'Stein', 'Papier', 'Schere');
    await actor.click(dialog().getByRole('button', { name: 'Herausfordern' }));
    expect(
      await screen.findByText('Carla ist herausgefordert. Deine Züge bleiben geheim.'),
    ).toBeInTheDocument();
    expect(mock.sent('POST /api/duels')[0]?.body).toEqual({
      opponentId: 3,
      stakeTaskId: 11,
      moves: ['rock', 'paper', 'scissors'],
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('AK-F3-1a „Zufällig wählen“ füllt alle drei Züge', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const { actor, server: mock } = await challengeDialog({
      'POST /api/duels': json(outgoing, 201),
    });
    await actor.click(dialog().getByRole('button', { name: 'Zufällig wählen' }));
    expect(moveChoices()).toHaveLength(3);
    await actor.click(dialog().getByRole('button', { name: 'Herausfordern' }));
    await screen.findByText(/ist herausgefordert/);
    expect(mock.sent('POST /api/duels')[0]?.body).toMatchObject({
      moves: ['scissors', 'scissors', 'scissors'],
    });
  });

  it('AK-F3-1b verlangt drei Züge und setzt den Fokus auf die fehlende Runde', async () => {
    const { actor, server: mock } = await challengeDialog();
    await chooseMoves(actor, 'Stein');
    await actor.click(dialog().getByRole('button', { name: 'Herausfordern' }));
    expect(dialog().getByRole('group', { name: 'Runde 2' })).toHaveAccessibleDescription(
      'Wähle einen Zug für Runde 2.',
    );
    expect(
      within(dialog().getByRole('group', { name: 'Runde 2' })).getByRole('radio', {
        name: 'Stein',
      }),
    ).toHaveFocus();
    expect(mock.sent('POST /api/duels')).toHaveLength(0);
  });

  it('AK-F3-1b bietet nur eigene aktive Aufgaben und nicht mich selbst an', async () => {
    await challengeDialog();
    expect(options('Gegen wen?').map((o) => o.textContent)).toEqual(['Ben', 'Carla']);
    expect(options('Dein Einsatz')).toHaveLength(3);
    expect(
      dialog().queryByRole('option', { name: /Küche wischen|Fenster/ }),
    ).not.toBeInTheDocument();
  });

  it('AK-F3-1c Abwesende sind „gerade weg“ und nicht wählbar', async () => {
    await challengeDialog({ 'GET /api/wg': json(fullWg([ben.id])) });
    expect(dialog().getByRole('option', { name: 'Ben (gerade weg)' })).toBeDisabled();
    expect(dialog().getByLabelText('Gegen wen?')).toHaveValue('3');
  });

  it('AK-F3-1c wechselt die Wahl nicht still, wenn die Person inzwischen weg ist', async () => {
    const { actor, server: mock } = await challengeDialog();
    mock.routes['GET /api/wg'] = json(fullWg([ben.id]));
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-01-01'));
    fireEvent.focus(window);
    await vi.waitFor(() =>
      expect(dialog().getByLabelText('Gegen wen?')).toHaveAccessibleDescription(
        /Ben ist gerade weg/,
      ),
    );
    expect(dialog().getByLabelText('Gegen wen?')).toHaveValue('2');
    await chooseMoves(actor, 'Stein', 'Stein', 'Stein');
    await actor.click(dialog().getByRole('button', { name: 'Herausfordern' }));
    expect(mock.sent('POST /api/duels')).toHaveLength(0);
  });

  it('AK-F3-1c zeigt 409 PERSON_ABWESEND mit der Servermeldung, Eingaben bleiben', async () => {
    const { actor } = await challengeDialog({
      'POST /api/duels': fail(
        409,
        'PERSON_ABWESEND',
        'Ben ist gerade weg. Das geht erst wieder, wenn Ben zurück ist.',
      ),
    });
    await chooseMoves(actor, 'Stein', 'Papier', 'Schere');
    await actor.click(dialog().getByRole('button', { name: 'Herausfordern' }));
    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'Ben ist gerade weg. Das geht erst wieder, wenn Ben zurück ist.',
    );
    expect(moveChoices()).toHaveLength(3);
  });

  it.each([
    ['ohne Mitbewohner', { 'GET /api/wg': json(wg) }, /Lade zuerst Mitbewohner ein/],
    [
      'ohne eigene Aufgabe',
      { 'GET /api/tasks': json(taskList([kitchen])) },
      /offene Aufgabe als Einsatz/,
    ],
    ['wenn alle weg sind', { 'GET /api/wg': json(fullWg([ben.id, carla.id])) }, /alle anderen weg/],
  ])('AK-F3-1b erklärt %s, was zu tun ist', async (_, routes, text) => {
    const { actor } = await open(routes);
    await actor.click(screen.getByRole('button', { name: 'Herausfordern' }));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('AK-F3-1d zeigt bei offenen Duellen keine Züge', async () => {
    await open();
    const sections = ['Für dich offen', 'Du wartest auf'].map((name) =>
      screen.getByRole('heading', { name }).closest('section')!,
    );
    for (const section of sections)
      expect(section.textContent.replace('Schere, Stein, Papier', '')).not.toMatch(
        /Stein|Schere|Papier/,
      );
  });

  it('AK-F3-1e zieht die eigene Herausforderung zurück', async () => {
    const { actor, server: mock } = await open({
      'POST /api/duels/42/withdraw': json(duel({ id: 42, status: 'withdrawn' })),
    });
    await actor.click(screen.getByRole('button', { name: /^Zurückziehen: Duell gegen Carla/ }));
    expect(await screen.findByText('Duell zurückgezogen.')).toBeInTheDocument();
    expect(mock.sent('POST /api/duels/42/withdraw')).toHaveLength(1);
  });
});

describe('Annehmen und spielen (US-F3-2)', () => {
  const played = { 'POST /api/duels/41/play': json(finishedDuel()) };

  async function playAll(routes: Routes = played) {
    const view = await playDialog(routes);
    await chooseMoves(view.actor, 'Schere', 'Stein', 'Papier');
    await view.actor.click(dialog().getByRole('button', { name: 'Spielen' }));
    return view;
  }

  it('AK-F3-2a wertet aus und zeigt Runde für Runde beide Züge', async () => {
    const { server: mock } = await playAll();
    expect(await screen.findByRole('dialog', { name: 'Duell-Ergebnis' })).toBeInTheDocument();
    expect(mock.sent('POST /api/duels/41/play')[0]?.body).toEqual({
      stakeTaskId: 11,
      moves: ['scissors', 'rock', 'paper'],
    });
    const rows = dialog()
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(rows[1]).toBe('Runde 1Ben: Papier<Du: Schere, gewinnt');
    expect(rows[2]).toBe('Runde 2Ben: Stein=Du: Stein, unentschieden');
  });

  it.each([
    ['ich gewinne', finishedDuel(), 'Gewonnen', '1:0. „Bad putzen“ geht an Ben.'],
    [
      'die andere Person gewinnt',
      finishedDuel({
        winner: ben,
        challengerWins: 2,
        opponentWins: 1,
        transferredTask: {
          id: 14,
          title: 'Küche wischen',
          dueDate: '2026-12-27',
        },
      }),
      'Knapp verloren',
      '2:1. „Küche wischen“ geht an dich.',
    ],
    [
      'unentschieden',
      finishedDuel({
        winner: null,
        challengerWins: 1,
        opponentWins: 1,
        transferredTask: null,
      }),
      'Unentschieden',
      '1:1. Alles bleibt, wie es ist.',
    ],
  ])('AK-F3-2b nennt die Folge, wenn %s', async (_, result, title, text) => {
    await playAll({ 'POST /api/duels/41/play': json(result) });
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(dialog().getByText(text)).toBeInTheDocument();
    expect(dialog().getByRole('button', { name: 'Fertig' })).toHaveAccessibleDescription(
      `${title} ${text}`,
    );
  });

  it('AK-F3-2d lehnt ab', async () => {
    const { actor, server: mock } = await open({
      'POST /api/duels/41/decline': json(duel({ status: 'declined' })),
    });
    await actor.click(screen.getByRole('button', { name: /^Ablehnen: Duell von Ben/ }));
    expect(
      await screen.findByText('Duell abgelehnt. Alles bleibt, wie es ist.'),
    ).toBeInTheDocument();
    expect(mock.sent('POST /api/duels/41/decline')).toHaveLength(1);
  });

  it('AK-F3-2e erklärt ohne eigene Aufgabe: ablehnen oder warten', async () => {
    const { actor } = await open({
      'GET /api/tasks': json(taskList([kitchen])),
    });
    await actor.click(screen.getByRole('button', { name: /^Spielen gegen Ben/ }));
    expect(await screen.findByText(/Lehne das Duell ab oder warte/)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('AK-F3-2f weist auf Abwesende hin; bei 409 bleibt alles eingegeben', async () => {
    const view = await playAll({
      'GET /api/wg': json(fullWg([ben.id])),
      'POST /api/duels/41/play': fail(
        409,
        'PERSON_ABWESEND',
        'Ben ist gerade weg. Das geht erst wieder, wenn Ben zurück ist.',
      ),
    });
    expect(screen.getByText(/Spielen geht erst, wenn Ben wieder da ist/)).toBeInTheDocument();
    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'Ben ist gerade weg. Das geht erst wieder',
    );
    expect(moveChoices()).toHaveLength(3);
    expect(view.server.sent('GET /api/duels').length).toBeGreaterThan(1);
  });

  it('AK-F3-2g erklärt, wenn das Duell nicht mehr offen ist, und lädt neu', async () => {
    const { server: mock } = await playAll({
      'POST /api/duels/41/play': fail(409, 'DUELL_NICHT_OFFEN', 'Dieses Duell gilt nicht mehr.'),
    });
    expect(await dialog().findByRole('alert')).toHaveTextContent(
      'Dieses Duell gilt nicht mehr. Schließe das Fenster',
    );
    await vi.waitFor(() => expect(mock.sent('GET /api/duels').length).toBeGreaterThan(1));
  });

  it('AK-F3-2a behält die Wahl, wenn der Einsatz wegfällt, und meldet es', async () => {
    const { actor, server: mock } = await playDialog();
    mock.routes['GET /api/tasks'] = json(taskList([kitchen]));
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2030-01-01'));
    fireEvent.focus(window);
    await vi.waitFor(() =>
      expect(dialog().getByLabelText('Dein Einsatz')).toHaveAccessibleDescription(
        /nicht mehr verfügbar/,
      ),
    );
    await chooseMoves(actor, 'Stein', 'Stein', 'Stein');
    await actor.click(dialog().getByRole('button', { name: 'Spielen' }));
    expect(mock.sent('POST /api/duels/41/play')).toHaveLength(0);
  });
});

describe('Ansehen (US-F3-3)', () => {
  it('AK-F3-3a zeigt Spiele, offene Duelle und den Verlauf; Beendete lassen sich ansehen', async () => {
    const { actor } = await open();
    const games = screen.getByRole('heading', { name: 'Spiele' }).closest('section')!;
    expect(within(games).getAllByRole('button')).toHaveLength(6);
    expect(screen.getByText('Du gewinnst 1:0, vor 2 Tagen')).toBeInTheDocument();
    expect(screen.getByText('Abgelehnt, vor 4 Tagen')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Ansehen/ })).toHaveLength(1);
    await actor.click(screen.getByRole('button', { name: /^Ansehen/ }));
    expect(dialog().getByRole('heading', { name: 'Gewonnen' })).toBeInTheDocument();
    await actor.click(dialog().getByRole('button', { name: 'Fertig' }));
    expect(screen.getByRole('button', { name: /^Ansehen/ })).toHaveFocus();
  });

  it('AK-F3-3a zeigt leere Listen mit Erklärung', async () => {
    await open({ 'GET /api/duels': json(duelList()) });
    expect(screen.queryByRole('heading', { name: 'Für dich offen' })).not.toBeInTheDocument();
    expect(screen.getByText('Keine offenen Herausforderungen von dir.')).toBeInTheDocument();
    expect(screen.getByText('Noch keine Duelle.')).toBeInTheDocument();
  });

  const showResult = async () => {
    const view = await open();
    await view.actor.click(screen.getByRole('button', { name: /^Ansehen/ }));
    return view;
  };

  it('AK-F3-3b die Animation lässt sich überspringen', async () => {
    const { actor } = await showResult();
    const final = dialog().getByRole('heading', { name: 'Gewonnen' }).closest('li')!;
    expect(final.style.animation).toBe('');
    await actor.click(dialog().getByRole('button', { name: 'Animation überspringen' }));
    expect(final.style.animation).toBe('none');
    expect(dialog().getByRole('button', { name: 'Fertig' })).toHaveFocus();
    expect(
      dialog().queryByRole('button', { name: 'Animation überspringen' }),
    ).not.toBeInTheDocument();
  });

  it('AK-F3-3b nach dem Ende der Animation gibt es nichts zu überspringen', async () => {
    await showResult();
    // jsdom kennt AnimationEvent nicht, React hört dort auf den alten Namen mit „webkit“.
    const final = dialog().getByRole('heading', { name: 'Gewonnen' }).closest('li')!;
    fireEvent(final, new Event('webkitAnimationEnd', { bubbles: true }));
    expect(
      dialog().queryByRole('button', { name: 'Animation überspringen' }),
    ).not.toBeInTheDocument();
  });

  it('AK-F3-3b ohne Animation bei „Bewegung reduzieren“', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduced-motion'),
      addEventListener() {},
      removeEventListener() {},
    }));
    await showResult();
    expect(
      dialog().queryByRole('button', { name: 'Animation überspringen' }),
    ).not.toBeInTheDocument();
  });
});

describe('Einbindung', () => {
  it('AK-F3-1a „Mein Plan“ öffnet das Herausfordern mit der Aufgabe als Einsatz', async () => {
    server();
    const { actor } = renderApp('/');
    await actor.click(
      await screen.findByRole('button', {
        name: 'Um Müll rausbringen duellieren',
      }),
    );
    expect(await screen.findByLabelText('Dein Einsatz')).toHaveValue('12');
  });

  it('AK-F3-2a „Mein Plan“ zeigt die Anfrage, zählt sie und spielt sie aus', async () => {
    const mock = server({ 'POST /api/duels/41/play': json(finishedDuel()) });
    const { actor } = renderApp('/');
    await actor.click(await screen.findByRole('button', { name: /^Spielen gegen Ben/ }));
    expect(within(nav()).getByRole('link', { name: /Mein Plan/ })).toHaveTextContent(
      '1 offene Anfrage',
    );
    expect(within(nav()).getByRole('link', { name: /Duelle/ })).toHaveTextContent(
      '1 offene Anfrage',
    );
    await screen.findByLabelText('Dein Einsatz');
    await chooseMoves(actor, 'Schere', 'Stein', 'Papier');
    mock.routes['GET /api/overview'] = json(planOverview());
    await actor.click(dialog().getByRole('button', { name: 'Spielen' }));
    expect(await screen.findByRole('heading', { name: 'Gewonnen' })).toBeInTheDocument();
    await actor.click(dialog().getByRole('button', { name: 'Fertig' }));
    // Die Anfrage ist weg: Der Fokus geht in den Inhalt.
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('AK-F3-3a „Mehr“ führt zu den Duellen und nennt die offenen', async () => {
    server();
    const { actor } = renderApp('/mehr');
    await actor.click(await screen.findByRole('link', { name: /^Zu den Duellen \(1 für dich\)/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Duelle' })).toBeInTheDocument();
  });

  it('AK-F3-3a ohne Duell-Routen erklärt die Seite den Fehler; Mein Plan und Tausch gehen weiter', async () => {
    server({
      'GET /api/duels': fail(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht.'),
      'GET /api/swaps': json(swapList()),
      'GET /api/overview': json(planOverview()),
    });
    const { actor } = renderApp('/duelle');
    expect(await screen.findByRole('alert')).toHaveTextContent('Das gibt es nicht.');
    expect(screen.getByRole('button', { name: 'Erneut versuchen' })).toBeInTheDocument();
    await actor.click(within(nav()).getByRole('link', { name: 'Tausch' }));
    expect(await screen.findByText('Gerade keine Angebote für dich.')).toBeInTheDocument();
    await actor.click(within(nav()).getByRole('link', { name: 'Mein Plan' }));
    expect(await screen.findByRole('heading', { name: 'Meine Aufgaben' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Minispiele im Verlauf', () => {
  const scores = { challenger: 36, opponent: 126 };
  const points = finishedDuel({ scores, rounds: [], challengerWins: 0, opponentWins: 0 });
  const played: DuelList = duelList({
    incoming: [duel({ game: 'setzkasten', seed: 7 })],
    history: [{ ...points, game: 'setzkasten', seed: 7 }],
  });

  it('AK-F3-5c: Punktestand statt Runden, im Verlauf und im Ergebnis', async () => {
    await open({ 'GET /api/duels': json(played) });
    expect(screen.getByText(/Du gewinnst 126:36 Punkte/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Ansehen:/ }));
    const dialog = screen.getByRole('dialog', { name: 'Duell-Ergebnis' });
    // Die Zahlen stehen groß da; der Satz darunter wiederholt sie nicht.
    expect(within(dialog).queryByText(/126:36/)).not.toBeInTheDocument();
    expect(within(dialog).getByText(/^„.+“ geht an .+\.$/)).toBeInTheDocument();
    const sides = within(within(dialog).getByRole('list', { name: 'Punktestände' }))
      .getAllByRole('listitem')
      .map((side) => side.textContent);
    expect(sides).toEqual(['Ben36 Punkte', 'Du126 Punkte']);
    expect(within(dialog).queryByText(/Runde/)).not.toBeInTheDocument();
  });

  it('ein unbekanntes Spiel lässt sich nur ablehnen', async () => {
    const unknown = duel({ game: 'angeln' as 'setzkasten', seed: 7 });
    await open({ 'GET /api/duels': json(duelList({ incoming: [unknown] })) });
    expect(screen.getByText('Dieses Spiel gibt es in deiner Version noch nicht. Lehne ab oder warte auf das nächste Update.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Spielen gegen/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Ablehnen:/ })).toBeEnabled();
  });
});
