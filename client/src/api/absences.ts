import { request } from './client';
import type { AbsenceInput, Id } from './types';

export const getAbsences = () => request('get', '/api/absences');
export const createAbsence = (body: AbsenceInput) => request('post', '/api/absences', { body });
export const deleteAbsence = (absenceId: Id) =>
  request('delete', '/api/absences/{absenceId}', { params: { absenceId } });
export const restoreAbsence = (absenceId: Id) =>
  request('post', '/api/absences/{absenceId}/restore', { params: { absenceId } });
