import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import type { Logger } from './logger.js';

export type FieldErrors = Record<string, string>;

/** Fachfehler mit HTTP-Status, maschinenlesbarem Code und deutscher Meldung (Q-IA-4). */
export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldErrors | undefined;

  constructor(status: number, code: string, message: string, fields?: FieldErrors) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function send(res: Response, error: AppError): void {
  const { code, message, fields } = error;
  res.status(error.status).json({ error: { code, message, ...(fields && { fields }) } });
}

function fromZod(error: ZodError): AppError {
  const fields = Object.fromEntries(
    error.issues.map((issue) => [issue.path.join('.') || 'body', issue.message]),
  );
  return new AppError(400, 'UNGUELTIGE_EINGABE', 'Bitte prüfe deine Eingaben.', fields);
}

/** Fehler von express.json() und Co. tragen einen 4xx-Status (Q-ZU-1: nie 500). */
function fromClientError(status: number, type: unknown): AppError {
  if (type === 'entity.too.large') {
    return new AppError(413, 'ZU_GROSS', 'Die Anfrage ist zu groß. Bitte sende weniger Daten.');
  }
  return new AppError(
    status,
    'UNGUELTIGE_EINGABE',
    'Die Anfrage konnte nicht gelesen werden. Bitte sende gültiges JSON.',
  );
}

function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) return fromZod(error);
  const { status, type } = (error ?? {}) as { status?: unknown; type?: unknown };
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return fromClientError(status, type);
  }
  return undefined;
}

export const apiNotFound: RequestHandler = (_req, res) => {
  send(res, new AppError(404, 'NICHT_GEFUNDEN', 'Diesen API-Pfad gibt es nicht.'));
};

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (error, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    // Vom Ausliefern einer Datei können Cache-Regel und Typ schon gesetzt sein (412, 416, 404).
    res.set('Cache-Control', 'no-store');
    res.removeHeader('Content-Type');
    const known = toAppError(error);
    if (known) {
      send(res, known);
      return;
    }
    logger.error('unerwarteter Fehler', {
      method: req.method,
      path: req.baseUrl + req.path,
      stack: error instanceof Error ? error.stack : String(error),
    });
    send(
      res,
      new AppError(
        500,
        'INTERNER_FEHLER',
        'Da ist etwas schiefgelaufen. Bitte versuche es später noch einmal.',
      ),
    );
  };
}
