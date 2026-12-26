import { request } from './client';
import type { LoginInput, RegisterInput } from './types';

export const getProviders = () => request('get', '/api/auth/providers');
export const getMe = () => request('get', '/api/auth/me');
export const register = (body: RegisterInput) => request('post', '/api/auth/register', { body });
export const login = (body: LoginInput) => request('post', '/api/auth/login', { body });
export const logout = () => request('post', '/api/auth/logout');
