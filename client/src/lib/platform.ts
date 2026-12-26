import { Capacitor } from '@capacitor/core';

export type ClientKind = 'web' | 'native';

/** Wert für die Kopfzeile X-WG-Client; er entscheidet auch zwischen Cookie und Bearer-Token. */
export function clientKind(): ClientKind {
  return Capacitor.isNativePlatform() ? 'native' : 'web';
}
