import path from 'node:path';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  it('nutzt Standardwerte, auch bei leeren Variablen', () => {
    const config = loadConfig({ PORT: '', GOOGLE_CLIENT_IDS: ' ' });
    expect(config.port).toBe(3000);
    expect(config.googleClientIds).toEqual([]);
    expect(config.cookieSecure).toBe(false);
    expect(config.dbPath.endsWith(path.join('data', 'wg.db'))).toBe(true);
  });

  it('liest Listen und schaltet in Produktion sichere Cookies ein', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      APPLE_CLIENT_IDS: 'a, b,',
      CORS_ORIGINS: 'https://wg.example',
      DB_PATH: ':memory:',
    });
    expect(config.appleClientIds).toEqual(['a', 'b']);
    expect(config.corsOrigins).toContain('https://wg.example');
    expect(config.cookieSecure).toBe(true);
    expect(config.dbPath).toBe(':memory:');
  });

  it('lässt COOKIE_SECURE ausdrücklich abschalten', () => {
    expect(loadConfig({ NODE_ENV: 'production', COOKIE_SECURE: 'false' }).cookieSecure).toBe(false);
  });

  it('bricht bei ungültigen Werten mit dem Namen der Variable ab', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
  });
});
