import { request } from './client';
import type { Id, IsoDate, TaskInput, TaskPatch } from './types';

export const listTasks = () => request('get', '/api/tasks');
export const createTask = (body: TaskInput) => request('post', '/api/tasks', { body });
export const updateTask = (taskId: Id, body: TaskPatch) =>
  request('patch', '/api/tasks/{taskId}', { params: { taskId }, body });
export const deleteTask = (taskId: Id) =>
  request('delete', '/api/tasks/{taskId}', { params: { taskId } });
export const restoreTask = (taskId: Id) =>
  request('post', '/api/tasks/{taskId}/restore', { params: { taskId } });
/** `dueDate` ist die angezeigte Fälligkeit: Ein Doppeltipp hakt so nicht den nächsten Termin ab. */
export const completeTask = (taskId: Id, dueDate: IsoDate) =>
  request('post', '/api/tasks/{taskId}/complete', { params: { taskId }, body: { dueDate } });
export const undoCompletion = (completionId: Id) =>
  request('post', '/api/completions/{completionId}/undo', { params: { completionId } });
