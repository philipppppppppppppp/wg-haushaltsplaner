/**
 * Prüft vor "npm install", "npm run db:seed" und "npm run dev", ob der Rechner passt,
 * und sagt auf Deutsch, was zu tun ist. Mit --ports auch, ob die Entwicklungs-Ports frei sind.
 *
 * Läuft absichtlich auch mit alten Node-Versionen: Importe ohne "node:", keine neuen Funktionen
 * vor der Versionsprüfung.
 */
import { existsSync, readFileSync } from 'fs';
import { connect } from 'net';
import util from 'util';

const MINDESTENS = 24;
const CLIENT_PORT = 5173;

function pruefeNode() {
  const version = process.versions.node;
  if (Number(version.split('.')[0]) >= MINDESTENS) return;
  console.error(
    [
      '',
      `Node.js ${version} ist zu alt. WG-Planer braucht Node.js ${MINDESTENS} oder neuer.`,
      `Was tun: Node.js ${MINDESTENS} von https://nodejs.org installieren (oder "nvm install ${MINDESTENS}"),`,
      'danach das Terminal (auch das in VS Code) neu öffnen und den Befehl wiederholen.',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

/** Wie der Server: erst die Umgebung, dann server/.env, sonst 3000. */
function serverPort() {
  const datei = new URL('../server/.env', import.meta.url);
  const ausDatei = existsSync(datei) ? util.parseEnv(readFileSync(datei, 'utf8')).PORT : '';
  return Number(process.env.PORT || ausDatei || 3000);
}

/** Antwortet jemand auf diesem Port? Verbinden ist auf allen Betriebssystemen verlässlich. */
function antwortet(host, port) {
  return new Promise((fertig) => {
    const socket = connect({ host, port });
    const ende = (belegt) => {
      socket.destroy();
      fertig(belegt);
    };
    socket.setTimeout(1000, () => ende(false));
    socket.once('connect', () => ende(true));
    socket.once('error', () => ende(false));
  });
}

async function istBelegt(port) {
  const antworten = await Promise.all(['127.0.0.1', '::1'].map((host) => antwortet(host, port)));
  return antworten.includes(true);
}

async function pruefePorts() {
  const port = serverPort();
  const ports = [
    { port, wer: 'den Server', abhilfe: 'oder mit der Variable PORT einen anderen Port wählen' },
    { port: CLIENT_PORT, wer: 'die Oberfläche', abhilfe: '' },
  ];
  let belegt = false;
  for (const eintrag of ports) {
    // Port 0 heißt "irgendein freier Port", da gibt es nichts zu prüfen.
    if (!eintrag.port || !(await istBelegt(eintrag.port))) continue;
    belegt = true;
    console.error(
      `\nPort ${eintrag.port} ist schon belegt, er wird für ${eintrag.wer} gebraucht.\n` +
        'Was tun: Läuft WG-Planer noch in einem anderen Terminal? Dort mit Strg+C beenden\n' +
        `(oder das andere Programm auf diesem Port schließen) ${eintrag.abhilfe}`.trim() +
        '.\n',
    );
  }
  if (belegt) process.exit(1);
}

pruefeNode();
if (process.argv.includes('--ports')) {
  pruefePorts().catch((fehler) => {
    console.error(fehler);
    process.exit(1);
  });
}
