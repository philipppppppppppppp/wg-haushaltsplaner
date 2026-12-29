import { peek, request } from './client';
import type { LoginInput, PasswordChangeInput, RegisterInput } from './types';

export const getProviders = () => request('get', '/api/auth/providers');
export const getMe = () => request('get', '/api/auth/me');
/** Wie getMe, ohne bei 401 selbst zur Anmeldung zu schalten. */
export const peekMe = () => peek('/api/auth/me');
export const register = (body: RegisterInput) => request('post', '/api/auth/register', { body });
export const login = (body: LoginInput) => request('post', '/api/auth/login', { body });
export const logout = () => request('post', '/api/auth/logout');
export const logoutAll = () => request('post', '/api/auth/logout-all');
export const updateMe = (name: string) => request('patch', '/api/auth/me', { body: { name } });
export const changePassword = (body: PasswordChangeInput) =>
  request('put', '/api/auth/password', { body });
