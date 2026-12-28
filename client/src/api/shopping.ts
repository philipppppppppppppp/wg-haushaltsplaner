import { request } from './client';
import type { CheckoutInput, Id, ShoppingItemInput } from './types';

export const getShoppingList = () => request('get', '/api/shopping');
export const addShoppingItem = (body: ShoppingItemInput) =>
  request('post', '/api/shopping/items', { body });
export const moveShoppingItem = (itemId: Id, inCart: boolean) =>
  request('patch', '/api/shopping/items/{itemId}', { params: { itemId }, body: { inCart } });
export const deleteShoppingItem = (itemId: Id) =>
  request('delete', '/api/shopping/items/{itemId}', { params: { itemId } });
export const restoreShoppingItem = (itemId: Id) =>
  request('post', '/api/shopping/items/{itemId}/restore', { params: { itemId } });
export const checkoutShopping = (body: CheckoutInput) =>
  request('post', '/api/shopping/checkout', { body });
export const undoCheckout = (checkoutId: Id) =>
  request('post', '/api/shopping/checkouts/{checkoutId}/undo', { params: { checkoutId } });
