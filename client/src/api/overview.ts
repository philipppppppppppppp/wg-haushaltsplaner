import { request } from './client';

export const getOverview = () => request('get', '/api/overview');
