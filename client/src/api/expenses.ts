import { request } from './client';
import type { Category, ExpenseInput, Id } from './types';

export interface ExpenseQuery {
  category?: Category;
  months?: number;
  before?: string;
}

export const listExpenses = (query: ExpenseQuery = {}) =>
  request('get', '/api/expenses', { query });
export const createExpense = (body: ExpenseInput) => request('post', '/api/expenses', { body });
export const updateExpense = (expenseId: Id, body: ExpenseInput) =>
  request('put', '/api/expenses/{expenseId}', { params: { expenseId }, body });
export const deleteExpense = (expenseId: Id) =>
  request('delete', '/api/expenses/{expenseId}', { params: { expenseId } });
export const restoreExpense = (expenseId: Id) =>
  request('post', '/api/expenses/{expenseId}/restore', { params: { expenseId } });
export const getExpenseStats = (month?: string) =>
  request('get', '/api/expense-stats', { query: { month } });
