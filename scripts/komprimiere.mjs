// Legt neben die gebauten Textdateien Brotli- und gzip-Fassungen (server/src/http/client.ts
// liefert sie aus). Einmal beim Bauen mit höchster Stufe kostet zur Laufzeit nichts.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const dir = process.argv[2];
if (!dir) {
  console.error('Aufruf: node komprimiere.mjs <Ordner>');
  process.exit(1);
}

const TEXT = new Set(['.js', '.css', '.html', '.svg', '.json']);

function brotli(data) {
  return brotliCompressSync(data, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
      [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    },
  });
}

for (const name of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
  if (!TEXT.has(path.extname(name))) continue;
  const file = path.join(dir, name);
  const data = readFileSync(file);
  writeFileSync(`${file}.br`, brotli(data));
  writeFileSync(`${file}.gz`, gzipSync(data, { level: constants.Z_BEST_COMPRESSION }));
}
