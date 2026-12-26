import { AppError } from '../lib/errors.js';
import { assertMayUndo, assertStillUndoable, undoUntil } from './undo.js';

const created = '2026-12-26T12:00:00.000Z';
const at = (instant: string) => new Date(instant);

describe('R10 Rückgängig', () => {
  it('gilt genau 10 Minuten', () => {
    expect(undoUntil(at(created))).toBe('2026-12-26T12:10:00.000Z');
    const operation = { createdAt: created, undoneAt: null };
    expect(() => assertStillUndoable(operation, at('2026-12-26T12:10:00.000Z'))).not.toThrow();
    expect(() => assertStillUndoable(operation, at('2026-12-26T12:10:00.001Z'))).toThrow(AppError);
  });

  it('gilt nur einmal', () => {
    const operation = { createdAt: created, undoneAt: created };
    expect(() => assertStillUndoable(operation, at(created))).toThrow(AppError);
  });

  it('erlaubt handelnde Person und Admins', () => {
    const member = { userId: 1, wgId: 1, role: 'member' as const };
    expect(() => assertMayUndo(member, 1)).not.toThrow();
    expect(() => assertMayUndo({ ...member, role: 'admin' }, 2)).not.toThrow();
    expect(() => assertMayUndo(member, 2)).toThrow(AppError);
  });
});
