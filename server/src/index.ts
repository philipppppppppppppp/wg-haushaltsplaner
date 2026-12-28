import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { migrate, openDatabase } from './db/database.js';
import { startCleanup } from './domain/cleanup.js';
import { createLogger } from './lib/logger.js';
import { closeServer, keepConnectionsOpen } from './lib/server.js';

const config = loadConfig();
const logger = createLogger(config.logLevel);
const db = openDatabase(config.dbPath);
logger.info('Migrationen angewendet', { migrations: migrate(db) });
const stopCleanup = startCleanup(db, logger, () => new Date());

const app = createApp({ db, config, logger, now: () => new Date() });
const server = app.listen(config.port, config.host, (error) => {
  if (error) {
    logger.error('Server konnte nicht starten', { stack: error.stack });
    process.exit(1);
  }
  logger.info('Server läuft', { host: config.host, port: config.port });
});
keepConnectionsOpen(server);

function shutdown(signal: string): void {
  logger.info('Server wird beendet', { signal });
  stopCleanup();
  closeServer(server, () => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
