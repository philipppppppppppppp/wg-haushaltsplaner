/* Abläufe mit einem Minispiel: ansehen, üben, herausfordern, annehmen. */
import { loadDuelDialogs } from '../../components/duel/LazyDuelDialogs';
import { preload } from '../../lib/preloadable';
import { screen, within } from '@testing-library/react';
import { createState, score } from 'spiele/setzkasten';
import { describe, expect, it } from 'vitest';
import { loadGame, saveGame } from '../../components/duel/games/storage';
import type { DuelList, DuelRun } from '../../api/types';
import { setRequestCounts } from '../../lib/counts';
import { duel, duelList, finishedDuel, fullWg, taskList } from '../../test-fixtures';
import { fail, json, mockServer, renderApp, type Routes } from '../../test-utils';

const SEED = 1;
const LOG = '000';
const POINTS = score(SEED, LOG)!;
const run: DuelRun = { runId: 9, game: 'setzkasten', seed: SEED, score: null };
const mine = duel({ game: 'setzkasten', seed: SEED });

async function open(routes: Routes = {}, lists: DuelList = duelList()) {
  setRequestCounts();
  const mock = mockServer({
    'GET /api/wg': json(fullWg()),
    'GET /api/tasks': json(taskList()),
    'GET /api/duels': json(lists),
    'POST /api/duels/runs': json(run),
    ...routes,
  });
  const view = renderApp('/duelle');
  await screen.findByRole('heading', { name: 'Verlauf' });
  return { server: mock, ...view };
}

type Actor = Awaited<ReturnType<typeof open>>['actor'];

const dialog = (name: string) => within(screen.getByRole('dialog', { name }));
const tile = () => screen.getByRole('button', { name: /Setzkasten/ });

/** Das erste Teil mit der Tastatur oben links ablegen. */
async function placeFirst(actor: Actor) {
  const pieces = await screen.findByRole('group', { name: 'Deine Teile' });
  within(pieces).getAllByRole('button')[0]!.focus();
  await actor.keyboard('{Enter}{ArrowLeft>8/}{ArrowUp>8/}{Enter}');
}

async function quit(actor: Actor) {
  await actor.click(screen.getByRole('button', { name: 'Beenden' }));
  const question = await screen.findByRole('dialog', { name: /beenden\?$/ });
  await actor.click(within(question).getByRole('button', { name: 'Beenden' }));
}

async function startChallenge(routes: Routes = {}) {
  const view = await open(routes);
  await view.actor.click(tile());
  await view.actor.click(dialog('Setzkasten').getByRole('button', { name: 'Herausfordern' }));
  await screen.findByLabelText('Gegen wen?');
  await view.actor.click(dialog('Herausfordern').getByRole('button', { name: 'Spielen' }));
  return view;
}

// Die Dialoge laden sonst beim ersten Öffnen nach; das prüft lazy.test.tsx.
beforeAll(() => preload(loadDuelDialogs));

describe('Spiel ansehen und üben', () => {
  it('zeigt Foto, Regeln und beide Knöpfe; Schere, Stein, Papier ohne „Üben“', async () => {
    const { actor } = await open();
    await actor.click(tile());
    const info = dialog('Setzkasten');
    expect(info.getByRole('img', { name: /Holzkasten/ })).toBeInTheDocument();
    expect(info.getByRole('list', { name: 'Regeln' })).toHaveTextContent('Mehr Punkte gewinnt.');
    expect(info.getByRole('button', { name: 'Üben' })).toBeInTheDocument();
    await actor.click(info.getByRole('button', { name: 'Schließen' }));
    await actor.click(screen.getByRole('button', { name: /Schere, Stein, Papier/ }));
    expect(
      dialog('Schere, Stein, Papier').queryByRole('button', { name: 'Üben' }),
    ).not.toBeInTheDocument();
  });

  it('Üben: spielen, beenden ohne Nachfrage, ohne Server', async () => {
    const { actor, server } = await open();
    await actor.click(tile());
    await actor.click(dialog('Setzkasten').getByRole('button', { name: 'Üben' }));
    await screen.findByRole('group', { name: 'Deine Teile' });
    await actor.click(screen.getByRole('button', { name: 'Beenden' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(server.sent('POST /api/duels/runs')).toHaveLength(0);
  });
});

describe('Herausfordern mit Setzkasten', () => {
  it('spielt, zeigt das Ergebnis und schickt nur das Protokoll ab', async () => {
    const { actor, server } = await startChallenge({ 'POST /api/duels': json(mine, 201) });
    await placeFirst(actor);
    await quit(actor);
    const form = dialog('Herausfordern');
    expect(form.getByText(String(POINTS))).toBeInTheDocument();
    await actor.click(form.getByRole('button', { name: 'An Ben schicken' }));
    expect(await screen.findByText(/Ben ist herausgefordert/)).toBeInTheDocument();
    expect(server.sent('POST /api/duels')[0]?.body).toEqual({
      opponentId: 2,
      stakeTaskId: 11,
      runId: 9,
      log: LOG,
    });
    expect(loadGame('run-9')).toBeNull();
  });

  it('das Ergebnis bleibt, wenn das Abschicken scheitert; nur die Auswahl ändert sich', async () => {
    const { actor, server } = await startChallenge({
      'POST /api/duels': fail(409, 'PERSON_ABWESEND', 'Ben ist gerade weg.'),
    });
    await placeFirst(actor);
    await quit(actor);
    const form = dialog('Herausfordern');
    await actor.click(form.getByRole('button', { name: 'An Ben schicken' }));
    expect(await form.findByRole('alert')).toHaveTextContent('Ben ist gerade weg.');
    expect(form.getByText(String(POINTS))).toBeInTheDocument();
    server.routes['POST /api/duels'] = json(mine, 201);
    await actor.selectOptions(form.getByLabelText('Gegen wen?'), 'Carla');
    await actor.click(form.getByRole('button', { name: 'An Carla schicken' }));
    expect(await screen.findByText(/Carla ist herausgefordert/)).toBeInTheDocument();
  });

  it('ein feststehendes Ergebnis wird ohne neues Spiel und ohne Protokoll geschickt', async () => {
    const { actor, server } = await startChallenge({
      'POST /api/duels/runs': json({ ...run, score: 412 }),
      'POST /api/duels': json(mine, 201),
    });
    const form = dialog('Herausfordern');
    expect(
      await form.findByText('Dein Ergebnis von 412 Punkten gilt noch, du spielst nicht neu.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Deine Teile' })).not.toBeInTheDocument();
    await actor.click(form.getByRole('button', { name: 'An Ben schicken' }));
    await screen.findByText(/Ben ist herausgefordert/);
    expect(server.sent('POST /api/duels')[0]?.body).toEqual({
      opponentId: 2,
      stakeTaskId: 11,
      runId: 9,
    });
  });

  it('zeigt die Meldung des Servers, wenn schon eine Herausforderung läuft', async () => {
    await startChallenge({
      'POST /api/duels/runs': fail(409, 'DUELL_LAEUFT', 'Deine Herausforderung läuft noch.'),
    });
    expect(await dialog('Herausfordern').findByRole('alert')).toHaveTextContent(
      'Deine Herausforderung läuft noch.',
    );
    expect(screen.queryByRole('group', { name: 'Deine Teile' })).not.toBeInTheDocument();
  });
});

describe('Annehmen mit Setzkasten', () => {
  const finished = {
    ...finishedDuel({
      scores: { challenger: 36, opponent: POINTS },
      rounds: [],
      challengerWins: 0,
      opponentWins: 0,
    }),
    game: 'setzkasten' as const,
    seed: SEED,
  };

  async function accept(routes: Routes) {
    const view = await open(routes, duelList({ incoming: [mine] }));
    await view.actor.click(screen.getByRole('button', { name: /^Spielen gegen Ben/ }));
    await screen.findByLabelText('Dein Einsatz');
    await view.actor.click(dialog('Duell gegen Ben').getByRole('button', { name: 'Spielen' }));
    return view;
  }

  it('schickt nach dem Spielen von selbst ab und zeigt beide Punktstände', async () => {
    const { actor, server } = await accept({ 'POST /api/duels/41/play': json(finished) });
    await placeFirst(actor);
    await quit(actor);
    const result = await screen.findByRole('dialog', { name: 'Duell-Ergebnis' });
    expect(within(result).getByRole('list', { name: 'Punktestände' })).toHaveTextContent(
      `Ben36 PunkteDu${POINTS} Punkte`,
    );
    expect(server.sent('POST /api/duels/41/play')[0]?.body).toEqual({
      stakeTaskId: 11,
      log: LOG,
    });
    expect(loadGame('duel-41')).toBeNull();
  });

  it('behält das Ergebnis, wenn das Abschicken scheitert, auch nach dem Schließen', async () => {
    const { actor, server } = await accept({
      'POST /api/duels/41/play': fail(409, 'PERSON_ABWESEND', 'Ben ist gerade weg.'),
    });
    await placeFirst(actor);
    await quit(actor);
    const form = dialog('Duell gegen Ben');
    expect(await form.findByRole('alert')).toHaveTextContent('Ben ist gerade weg.');
    await actor.click(form.getByRole('button', { name: 'Später' }));
    await actor.click(screen.getByRole('button', { name: /^Spielen gegen Ben/ }));
    await screen.findByLabelText('Dein Einsatz');
    server.routes['POST /api/duels/41/play'] = json(finished);
    await actor.click(
      dialog('Duell gegen Ben').getByRole('button', { name: 'Erneut abschicken' }),
    );
    expect(await screen.findByRole('dialog', { name: 'Duell-Ergebnis' })).toBeInTheDocument();
    expect(server.sent('POST /api/duels/41/play')).toHaveLength(2);
  });

  it('setzt eine unterbrochene Partie fort', async () => {
    saveGame('duel-41', { log: LOG, score: POINTS, done: false });
    await accept({});
    await screen.findByRole('group', { name: 'Deine Teile' });
    expect(screen.getByRole('dialog', { name: 'Setzkasten' })).toHaveTextContent(
      `Noch ${30 - 1} Teile`,
    );
    expect(createState(SEED).hand).toHaveLength(3);
  });
});
