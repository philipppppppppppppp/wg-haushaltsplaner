import { request } from './client';
import type { Id, PaymentInput } from './types';

export const getSettlement = () => request('get', '/api/settlement');
export const createPayment = (body: PaymentInput) =>
  request('post', '/api/settlement/payments', { body });
export const undoPayment = (paymentId: Id) =>
  request('post', '/api/settlement/payments/{paymentId}/undo', { params: { paymentId } });
