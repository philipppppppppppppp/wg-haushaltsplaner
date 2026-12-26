import { loadConfig } from '../config.js';
import { createLogger } from '../lib/logger.js';
import { migrate, openDatabase } from './database.js';

const config = loadConfig();
const db = openDatabase(config.dbPath);
const applied = migrate(db);
createLogger(config.logLevel).info('Migrationen angewendet', { migrations: applied });
db.close();
