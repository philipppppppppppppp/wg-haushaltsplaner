/** Wartezeiten und Beenden des HTTP-Servers. */
import type { Server } from 'node:http';
import { Server as NetServer, type Socket } from 'node:net';

/** Der Browser behält die Verbindung, solange jemand die App bedient (Node-Vorgabe: 5 s). */
const KEEP_ALIVE_MS = 65_000;

/** Offene Verbindungen je Server, um beim Beenden in die Sendepuffer zu schauen. */
const connections = new WeakMap<Server, Set<Socket>>();

export function keepConnectionsOpen(server: Server): void {
  server.keepAliveTimeout = KEEP_ALIVE_MS;
  // Muss länger sein, damit die Grenze für Header nicht früher zuschlägt.
  server.headersTimeout = KEEP_ALIVE_MS + 1_000;

  const open = new Set<Socket>();
  connections.set(server, open);
  server.on('connection', (socket) => {
    open.add(socket);
    socket.on('close', () => open.delete(socket));
  });
}

const isSending = (server: Server) =>
  [...(connections.get(server) ?? [])].some((socket) => socket.writableLength > 0);

/**
 * Freie Verbindungen werden wiederholt geschlossen: Eine, die gerade antwortet, bliebe sonst bis
 * zum Ablauf offen und hielte das Beenden auf. Für Node ist eine Verbindung schon frei, wenn die
 * Antwort noch im Sendepuffer liegt, deshalb wird gewartet, bis alle Puffer leer sind. Aus demselben
 * Grund steht hier das `close` von `node:net`, das von `node:http` räumt sofort selbst auf.
 */
export function closeServer(server: Server, done: () => void): void {
  const sweep = () => {
    if (!isSending(server)) server.closeIdleConnections();
  };
  const timer = setInterval(sweep, 100);
  NetServer.prototype.close.call(server, () => {
    clearInterval(timer);
    done();
  });
  sweep();
}
