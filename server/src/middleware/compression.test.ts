import { apiApp, call, type Person } from '../test/apiApp.js';

/** WG mit so vielen Aufgaben, dass /api/tasks und /api/wg sicher über 1 kB liegen. */
async function filled() {
  const api = apiApp();
  const people = api.household(...Array.from({ length: 12 }, (_, i) => `Mitbewohnerin ${i}`));
  const anna = people[0]!;
  for (let i = 0; i < 10; i += 1) {
    await call(api, anna, 'post', '/api/tasks')
      .send({ title: `Aufgabe ${i}`, intervalDays: 7, dueDate: '2026-12-31' })
      .expect(201);
  }
  return { api, anna };
}

const fetch = (ctx: { api: ReturnType<typeof apiApp>; anna: Person }, url: string, enc: string) =>
  call(ctx.api, ctx.anna, 'get', url).set('Accept-Encoding', enc);

describe('Kompression der API', () => {
  it.each([
    ['gzip, deflate, br', 'br'],
    ['gzip', 'gzip'],
    ['identity', undefined],
  ])('„%s“: große Antworten kommen als %s und bleiben no-store', async (accept, encoding) => {
    const res = await fetch(await filled(), '/api/tasks', accept);
    expect(res.status).toBe(200);
    expect(res.headers['content-encoding']).toBe(encoding);
    expect(res.headers.vary).toContain('Accept-Encoding');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(JSON.stringify(res.body).length).toBeGreaterThan(1024);
  });

  it('lässt kleine Antworten unkomprimiert', async () => {
    const res = await fetch(await filled(), '/api/health', 'br, gzip');
    expect(res.headers['content-encoding']).toBeUndefined();
  });

  it.each(['/api/wg', '/API/WG/'])(
    '%s bleibt unkomprimiert, weil der Einladungscode darin steht',
    async (url) => {
      const res = await fetch(await filled(), url, 'br, gzip');
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body).length).toBeGreaterThan(1024);
      expect(res.headers['content-encoding']).toBeUndefined();
    },
  );

  it.each(['/api/auth/register', '/API/Auth/register'])(
    '%s (Token für die App) bleibt unkomprimiert, auch wenn die Antwort groß ist',
    async (url) => {
      // Lange erlaubte Eingaben machen die Antwort nicht größer als 1 kB, deshalb eigene Route.
      const api = apiApp({
        mount: (router) => {
          router.post(['/auth/register', '/other'], (_req, res) => {
            res.json({ token: 'x'.repeat(5000) });
          });
        },
      });
      const post = (target: string) =>
        call(api, { id: 0, token: 'x' }, 'post', target).set('Accept-Encoding', 'br, gzip');
      expect((await post(url)).headers['content-encoding']).toBeUndefined();
      expect((await post('/api/other')).headers['content-encoding']).toBe('br');
    },
  );
});
