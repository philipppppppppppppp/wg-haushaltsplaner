/** Wartezeiten und Beenden des HTTP-Servers. */
import type { Server } from 'node:http';

/** Der Browser behält die Verbindung, solange jemand die App bedient (Node-Vorgabe: 5 s). */
const KEEP_ALIVE_MS = 65_000;

export function keepConnectionsOpen(server: Server): void {
  server.keepAliveTimeout = KEEP_ALIVE_MS;
  // Muss länger sein, damit die Grenze für Header nicht früher zuschlägt.
  server.headersTimeout = KEEP_ALIVE_MS + 1_000;
}

/**
 * `close` schließt nur die jetzt freien Verbindungen. Eine, die gerade antwortet, bliebe danach
 * bis zum Ablauf offen und hielte das Beenden auf, deshalb wird wiederholt aufgeräumt.
 */
export function closeServer(server: Server, done: () => void): void {
  const sweep = setInterval(() => server.closeIdleConnections(), 100);
  server.close(() => {
    clearInterval(sweep);
    done();
  });
}
