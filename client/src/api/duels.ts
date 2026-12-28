import { request } from './client';
import type { DuelInput, DuelPlayInput, Id, MiniGameId } from './types';

export const listDuels = () => request('get', '/api/duels');
export const createDuel = (body: DuelInput) => request('post', '/api/duels', { body });
export const playDuel = (duelId: Id, body: DuelPlayInput) =>
  request('post', '/api/duels/{duelId}/play', { params: { duelId }, body });
export const declineDuel = (duelId: Id) =>
  request('post', '/api/duels/{duelId}/decline', { params: { duelId } });
export const withdrawDuel = (duelId: Id) =>
  request('post', '/api/duels/{duelId}/withdraw', { params: { duelId } });
/** Startlage für ein Minispiel; eine offene wird wiederverwendet. */
export const startDuelRun = (game: MiniGameId) =>
  request('post', '/api/duels/runs', { body: { game } });
