import { request } from './client';
import type { Id } from './types';

export const getWg = () => request('get', '/api/wg');
export const createWg = (name: string) => request('post', '/api/wg', { body: { name } });
export const joinWg = (code: string) => request('post', '/api/wg/join', { body: { code } });
export const renewInviteCode = () => request('post', '/api/wg/code');
export const makeAdmin = (userId: Id) =>
  request('post', '/api/wg/members/{userId}/admin', { params: { userId } });
export const removeMember = (userId: Id) =>
  request('delete', '/api/wg/members/{userId}', { params: { userId } });
export const restoreMember = (userId: Id) =>
  request('post', '/api/wg/members/{userId}/restore', { params: { userId } });
export const leaveWg = () => request('post', '/api/wg/leave');
