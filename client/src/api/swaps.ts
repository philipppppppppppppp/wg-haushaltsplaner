import { request } from './client';
import type { Id, SwapInput } from './types';

export const listSwaps = () => request('get', '/api/swaps');
export const createSwap = (body: SwapInput) => request('post', '/api/swaps', { body });
export const acceptSwap = (swapId: Id) =>
  request('post', '/api/swaps/{swapId}/accept', { params: { swapId } });
export const declineSwap = (swapId: Id) =>
  request('post', '/api/swaps/{swapId}/decline', { params: { swapId } });
export const withdrawSwap = (swapId: Id) =>
  request('post', '/api/swaps/{swapId}/withdraw', { params: { swapId } });
