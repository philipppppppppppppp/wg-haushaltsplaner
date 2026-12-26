import { request } from './client';

export const getWg = () => request('get', '/api/wg');
export const createWg = (name: string) => request('post', '/api/wg', { body: { name } });
export const joinWg = (code: string) => request('post', '/api/wg/join', { body: { code } });
