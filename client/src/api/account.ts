import { request } from './client';
import type { AccountDeleteInput } from './types';

export const getAccountExport = () => request('get', '/api/account/export');
export const deleteAccount = (body: AccountDeleteInput) =>
  request('delete', '/api/account', { body });
