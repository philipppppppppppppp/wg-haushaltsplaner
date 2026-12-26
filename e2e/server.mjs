/*
 * Startet den gebauten Server für die Browsertests mit einer frischen Datenbank in e2e/.tmp.
 * Der Datenbankpfad wird hier fest gesetzt, damit die Tests nie server/data berühren.
 */
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const tmp = new URL('./.tmp/', import.meta.url);
rmSync(tmp, { recursive: true, force: true });
process.env.DB_PATH = fileURLToPath(new URL('e2e.db', tmp));
process.env.CLIENT_DIST = fileURLToPath(new URL('../client/dist', import.meta.url));
await import('../server/dist/index.js');
