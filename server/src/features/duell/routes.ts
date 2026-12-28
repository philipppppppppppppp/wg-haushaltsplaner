/** /api/duels*: Duell um Aufgaben (F3), mit Schere-Stein-Papier oder Minispielen. */
import { Router, type RequestHandler } from 'express';
import { GAME_IDS } from 'spiele';
import { z } from 'zod';
import {
  bodyId,
  memberOnly,
  parse,
  parseEmpty,
  pathId,
  type RouteDeps,
} from '../../http/routes.js';
import { currentActor } from '../../middleware/auth.js';
import type { Guards } from '../../middleware/guards.js';
import {
  invalid,
  LOG_MESSAGE,
  MAX_LOG_LENGTH,
  MOVES_MESSAGE,
  NO_LOG_MESSAGE,
  NO_MOVES_MESSAGE,
} from './entry.js';
import { isMoves, type Move } from '../../domain/duelRules.js';
import { createDuellService } from './service.js';

const stakeTaskId = bodyId('Bitte wähle eine deiner Aufgaben als Einsatz.');
/** Ein Feld, eine Meldung: auch ein einzelner falscher Zug zählt als `moves`. */
const moves = z.custom<Move[]>(isMoves, { error: MOVES_MESSAGE });
/** Länge zuerst (abort), dann die erlaubten Zeichen. Nachgespielt wird im Service. */
const log = z
  .string({ error: LOG_MESSAGE })
  .max(MAX_LOG_LENGTH, { error: LOG_MESSAGE, abort: true })
  .regex(/^[!-~]*$/, { error: LOG_MESSAGE });
const runId = bodyId('Bitte starte das Spiel noch einmal.');
const opponentId = bodyId('Bitte wähle, wen du herausforderst.');

/** Ein Feld der anderen Eingabeform bekommt seine eigene Meldung. */
const not = (error: string) => z.never({ error }).optional();

const movesInput = {
  duel: z.strictObject({
    opponentId,
    stakeTaskId,
    game: z.literal('ssp', { error: NO_MOVES_MESSAGE }).optional(),
    moves,
  }),
  play: z.strictObject({ stakeTaskId, moves }),
};
const logInput = {
  duel: z.strictObject({
    opponentId,
    stakeTaskId,
    runId,
    // Fehlt, wenn die Startlage schon gespielt ist; das prüft der Service.
    log: log.optional(),
    moves: not(NO_MOVES_MESSAGE),
  }),
  play: z.strictObject({ stakeTaskId, log, moves: not(NO_MOVES_MESSAGE) }),
};
const runInput = z.strictObject({
  game: z.enum(GAME_IDS, { error: 'Dieses Spiel kennen wir nicht.' }),
});

/** Welche Form gemeint ist, sagt ihr Schlüsselfeld; ohne eines gelten die Züge. */
function formOf(body: unknown) {
  if (typeof body !== 'object' || body === null) return movesInput;
  return 'log' in body || 'runId' in body ? logInput : movesInput;
}

/** `log` neben `moves` bei ssp: eine verständliche Meldung statt „unbekanntes Feld“. */
function assertNoLogWithMoves(body: unknown): void {
  if (typeof body !== 'object' || body === null) return;
  const sspChosen = 'game' in body && body.game === 'ssp';
  if (sspChosen && ('log' in body || 'runId' in body)) throw invalid('log', NO_LOG_MESSAGE);
}

export function duellRouter({ db, now }: RouteDeps, guards: Guards): Router {
  const duell = createDuellService(db, { now });
  const member = memberOnly(guards);
  const router = Router();

  router.get('/', member, (_req, res) => {
    res.json(duell.list(currentActor(res)));
  });
  router.post('/runs', member, (req, res) => {
    res.json(duell.startRun(currentActor(res), parse(runInput, req.body)));
  });
  router.post('/', member, (req, res) => {
    assertNoLogWithMoves(req.body);
    const input = parse(formOf(req.body).duel, req.body);
    res.status(201).json(duell.challenge(currentActor(res), input));
  });
  router.post('/:duelId/play', member, (req, res) => {
    const duelId = pathId(req.params.duelId);
    const input = parse(formOf(req.body).play, req.body);
    res.json(duell.play(currentActor(res), { duelId, ...input }));
  });

  const end =
    (action: 'decline' | 'withdraw'): RequestHandler =>
    (req, res) => {
      parseEmpty(req.body);
      res.json(duell[action](currentActor(res), { duelId: pathId(req.params.duelId) }));
    };
  router.post('/:duelId/decline', member, end('decline'));
  router.post('/:duelId/withdraw', member, end('withdraw'));
  return router;
}
