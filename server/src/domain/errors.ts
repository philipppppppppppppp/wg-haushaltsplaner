/** Fachfehler, die mehrere Features brauchen. Codes und Meldungen: docs/api/konventionen.md. */
import { AppError } from '../lib/errors.js';

export const notFound = () =>
  new AppError(404, 'NICHT_GEFUNDEN', 'Das gibt es nicht (mehr). Lade die Seite neu.');

export const adminOnly = () =>
  new AppError(403, 'NUR_ADMIN', 'Das dürfen nur Admins. Frag eine Person mit Adminrecht.');

export const undoForbidden = () =>
  new AppError(
    403,
    'NUR_URHEBER_ODER_ADMIN',
    'Rückgängig machen kann nur, wer es getan hat, oder ein Admin.',
  );

export const undoImpossible = () =>
  new AppError(
    409,
    'RUECKGAENGIG_NICHT_MOEGLICH',
    'Rückgängig geht nicht mehr: Die Zeit ist um oder es hat sich inzwischen etwas geändert.',
  );
