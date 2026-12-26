import { scryptSync } from 'node:crypto';
import { COMMON_PASSWORDS } from './common-passwords.js';
import { hashPassword, needsRehash, newPasswordProblem, verifyPassword } from './password.js';

// Jeder Hash rechnet absichtlich lange (scrypt), auf langsamen Rechnern reichen 5 s nicht.
describe('Passwörter', { timeout: 30_000 }, () => {
  it('AK-A-1a: speichert scrypt mit eigenem Salt, nie das Passwort', async () => {
    const [a, b] = await Promise.all([hashPassword('Füchse 🦊 im Flur'), hashPassword('gleich-lang')]);
    expect(a).toMatch(/^scrypt\$131072\$8\$1\$[A-Za-z0-9+/=]{24}\$[A-Za-z0-9+/=]{88}$/);
    expect(a).not.toContain('Flur');
    expect(a.split('$')[4]).not.toBe(b.split('$')[4]);
    await expect(verifyPassword('Füchse 🦊 im Flur', a)).resolves.toBe(true);
    await expect(verifyPassword('füchse 🦊 im Flur', a)).resolves.toBe(false);
    await expect(verifyPassword('Füchse 🦊 im Flur ', a)).resolves.toBe(false);
  });

  it('AK-A-1e: ohne oder mit kaputtem Hash ist nichts richtig', async () => {
    await expect(verifyPassword('egal', null)).resolves.toBe(false);
    for (const stored of ['', 'klartext', 'scrypt$2$8$1$$', 'scrypt$2$8$1$c2FsdA==$=']) {
      await expect(verifyPassword('klartext', stored)).resolves.toBe(false);
    }
  });

  it('AK-A-1a: prüft ältere Parameter weiter und verlangt dann einen neuen Hash', async () => {
    const salt = Buffer.from('altes-salz');
    const key = scryptSync('altes-passwort', salt, 64, { N: 1024, r: 8, p: 1 });
    const old = `scrypt$1024$8$1$${salt.toString('base64')}$${key.toString('base64')}`;
    await expect(verifyPassword('altes-passwort', old)).resolves.toBe(true);
    expect(needsRehash(old)).toBe(true);
    expect(needsRehash(await hashPassword('neu-und-lang'))).toBe(false);
  });

  it.each([
    ['1234567', 'mindestens 8'],
    ['x'.repeat(129), 'höchstens 128'],
    ['password', 'zu häufig'],
    ['PassWort123', 'zu häufig'],
    ['123456789', 'zu häufig'],
  ])('AK-A-1b, AK-A-7c: lehnt „%s“ ab', (password, message) => {
    expect(newPasswordProblem(password)).toContain(message);
  });

  it('AK-A-7c: erlaubt 8 bis 128 Zeichen ohne Vorgaben an Zeichenarten', () => {
    for (const password of ['🦊🐻🐼🐸🐙🦉🐢🐝', 'nur kleine wörter', 'x1!'.repeat(42)]) {
      expect(newPasswordProblem(password)).toBeNull();
    }
  });

  it('AK-A-1b: die Sperrliste hat mindestens 3000 Einträge ab 8 Zeichen', () => {
    const words = COMMON_PASSWORDS.split('\n').filter(Boolean);
    expect(new Set(words).size).toBeGreaterThanOrEqual(3000);
    expect(words.every((word) => word.length >= 8 && word === word.toLowerCase())).toBe(true);
  });
});
