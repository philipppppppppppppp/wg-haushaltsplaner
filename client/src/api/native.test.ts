/* Native App: Bearer-Token statt Cookie (login-konzept.md, Abschnitt 3). */
import { request } from './client';
import { tokenStore } from './token';
import { json, mockServer, wg } from '../test-utils';

const stored = new Map<string, string>();

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: stored.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => void stored.set(key, value),
    remove: async ({ key }: { key: string }) => void stored.delete(key),
  },
}));

describe('native App', () => {
  it('speichert das Token, sendet es als Bearer und löscht es wieder', async () => {
    const server = mockServer({ 'GET /api/wg': json(wg) });
    await tokenStore.set('geheim');
    await tokenStore.load();
    await request('get', '/api/wg');
    expect(server.calls[0]?.headers).toMatchObject({ Authorization: 'Bearer geheim', 'X-WG-Client': 'native' });
    await tokenStore.clear();
    expect(stored.size).toBe(0);
  });
});
