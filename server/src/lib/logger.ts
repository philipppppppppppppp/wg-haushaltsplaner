/**
 * Strukturierter JSON-Logger, eine Zeile pro Ereignis auf stdout.
 * Regel: keine personenbezogenen Daten (keine E-Mail, Namen, Passwörter, Tokens).
 * Felder, deren Name danach aussieht, werden zur Sicherheit unkenntlich gemacht.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

type Fields = Record<string, unknown>;

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const SENSITIVE = /pass|token|secret|mail|name|authorization|cookie/i;

function scrub(fields: Fields): Fields {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, SENSITIVE.test(key) ? '[entfernt]' : value]),
  );
}

export function createLogger(
  minLevel: LogLevel,
  write: (line: string) => void = (line) => process.stdout.write(line),
) {
  const log = (level: LogLevel, msg: string, fields: Fields = {}) => {
    if (ORDER[level] < ORDER[minLevel]) return;
    const entry = { ...scrub(fields), time: new Date().toISOString(), level, msg };
    write(`${JSON.stringify(entry)}\n`);
  };
  return {
    debug: (msg: string, fields?: Fields) => log('debug', msg, fields),
    info: (msg: string, fields?: Fields) => log('info', msg, fields),
    warn: (msg: string, fields?: Fields) => log('warn', msg, fields),
    error: (msg: string, fields?: Fields) => log('error', msg, fields),
  };
}

export type Logger = ReturnType<typeof createLogger>;
