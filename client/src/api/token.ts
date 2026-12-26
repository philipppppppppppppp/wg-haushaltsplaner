/*
 * Bearer-Token der nativen App (login-konzept.md, Abschnitt 3). Im Browser bleibt er leer,
 * dort trägt das httpOnly-Cookie die Sitzung. Dauerhaft gespeichert wird in @capacitor/preferences;
 * der sichere Speicher kommt mit #19.
 */
import { clientKind } from '../lib/platform';

const KEY = 'wg.token';
let token: string | null = null;

async function preferences() {
  const { Preferences } = await import('@capacitor/preferences');
  return Preferences;
}

export const tokenStore = {
  get: (): string | null => token,
  /** Beim Start der nativen App einmal laden. */
  async load(): Promise<void> {
    if (clientKind() !== 'native') return;
    token = (await (await preferences()).get({ key: KEY })).value;
  },
  async set(value: string): Promise<void> {
    if (clientKind() !== 'native') return;
    token = value;
    await (await preferences()).set({ key: KEY, value });
  },
  async clear(): Promise<void> {
    token = null;
    if (clientKind() !== 'native') return;
    await (await preferences()).remove({ key: KEY });
  },
};
