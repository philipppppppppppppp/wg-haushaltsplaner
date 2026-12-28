import { cleanText } from './text.js';

it.each(['\u200B', '\u00AD', '\u200D', '\u2060', '\uFEFF', ' \u200B \u2060 '])(
  'Q-SE-4: Text nur aus Unsichtbarem (%j) gilt als leer',
  (value) => expect(cleanText(value)).toBe(''),
);

it('Q-SE-4: Zeichen für die Schreibrichtung und Steuerzeichen werden entfernt', () => {
  const marks = '\u202A\u202B\u202C\u202D\u202E\u2066\u2067\u2068\u2069';
  expect(cleanText(`Bad${marks} putzen\u0000`)).toBe('Bad putzen');
});

it('Q-SE-4: zusammengesetzte Emojis bleiben ganz', () => {
  expect(cleanText(' 👩‍🍳 Küche ')).toBe('👩‍🍳 Küche');
  expect(cleanText('👨‍👩‍👧')).toBe('👨‍👩‍👧');
});
