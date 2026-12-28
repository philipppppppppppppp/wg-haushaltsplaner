/** Säuberung aller Freitexte (Namen, Titel, Gründe), an einer Stelle. */

/** Steuerzeichen und Zeichen, die die Schreibrichtung umdrehen und so anderen Text vortäuschen. */
const REMOVED = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu;

/** Nur Unsichtbares (Leerraum, breitenlose Zeichen): Das sieht leer aus und zählt als leer. */
const INVISIBLE = /^[\p{Default_Ignorable_Code_Point}\s]*$/u;

/** In Emojis bleibt der unsichtbare Verbinder U+200D erhalten. Vorher die Länge begrenzen. */
export function cleanText(value: string): string {
  const clean = value.replace(REMOVED, '').trim();
  return INVISIBLE.test(clean) ? '' : clean;
}
