import { once } from 'node:events';
import { Agent, createServer, get, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { closeServer, keepConnectionsOpen } from './server.js';

it('hält Verbindungen offen und beendet sich trotzdem sofort', async () => {
  const server = createServer((req, res) => {
    setTimeout(() => res.end('ok'), req.url === '/langsam' ? 300 : 0);
  });
  keepConnectionsOpen(server);
  expect([server.keepAliveTimeout, server.headersTimeout]).toEqual([65_000, 66_000]);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const agent = new Agent({ keepAlive: true });
  const fetch = (url: string) =>
    new Promise<void>((resolve, reject) => {
      get({ host: '127.0.0.1', port, path: url, agent }, (res) => {
        res.resume().on('end', resolve);
      }).on('error', reject);
    });

  // Eine Verbindung wartet frei, eine antwortet noch, während der Server beendet wird.
  const running = fetch('/langsam');
  await fetch('/schnell');
  const started = Date.now();
  await new Promise<void>((resolve) => closeServer(server, resolve));
  await running;
  expect(Date.now() - started).toBeLessThan(2_000);
  agent.destroy();
});

it('kappt beim Beenden keine Antwort, die noch im Sendepuffer liegt', async () => {
  const size = 16 * 1024 * 1024;
  const server = createServer((_req, res) => res.end(Buffer.alloc(size)));
  keepConnectionsOpen(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const agent = new Agent({ keepAlive: true });
  const res = await new Promise<IncomingMessage>((resolve, reject) => {
    get({ host: '127.0.0.1', port, agent }, resolve).on('error', reject);
  });

  // Der Empfänger liest noch nicht: Die Antwort ist fertig geschrieben, aber nicht übertragen.
  const closed = new Promise<void>((resolve) => closeServer(server, resolve));
  await sleep(300);
  let received = 0;
  for await (const chunk of res) received += (chunk as Buffer).length;
  await closed;
  expect(received).toBe(size);
  agent.destroy();
});
