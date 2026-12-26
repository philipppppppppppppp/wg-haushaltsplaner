/** `npm run db:seed`: legt die erfundene Demo-WG an. In der Produktion verboten. */
import { loadConfig } from '../config.js';
import { createLogger } from '../lib/logger.js';
import { hashPassword } from '../lib/password.js';
import { migrate, openDatabase } from './database.js';
import { seedDemo } from './seed.js';

const config = loadConfig();
const logger = createLogger(config.logLevel);

if (config.isProduction) {
  logger.error('Abgebrochen: Demo-Daten dürfen nicht in die Produktion (NODE_ENV=production).');
  process.exit(1);
}

const db = openDatabase(config.dbPath);
migrate(db);
const created = await seedDemo(db, { now: () => new Date(), hashPassword });
logger.info(
  created
    ? 'Demo-WG angelegt. Anmeldung: siehe README bzw. server/src/db/seed.ts'
    : 'Demo-WG ist schon da, nichts geändert',
);
db.close();
