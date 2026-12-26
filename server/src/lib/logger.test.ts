import { createLogger } from './logger.js';

describe('createLogger', () => {
  it('schreibt ab der eingestellten Stufe eine JSON-Zeile', () => {
    const lines: string[] = [];
    const logger = createLogger('info', (line) => lines.push(line));
    logger.debug('unsichtbar');
    logger.info('start', { port: 3000 });
    logger.warn('achtung');
    logger.error('kaputt');
    expect(lines).toHaveLength(3);
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ level: 'info', msg: 'start', port: 3000 });
  });

  it('entfernt Werte aus Feldern mit personenbezogenen Namen', () => {
    const lines: string[] = [];
    createLogger('debug', (line) => lines.push(line)).debug('x', {
      email: 'a@wg.local',
      sessionToken: 'abc',
      userId: 1,
    });
    expect(lines[0]).not.toContain('a@wg.local');
    expect(lines[0]).not.toContain('abc');
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({ userId: 1 });
  });
});
