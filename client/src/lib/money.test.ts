import { describe, expect, it } from 'vitest';
import { amountInput, formatEuro, parseAmount } from './money';

const plain = (cents: number) => formatEuro(cents).replace(/\s/g, ' ');

describe('Betragseingabe', () => {
  it.each([
    ['12,50', 1250],
    ['12.50', 1250],
    ['1.234,56', 123456],
    ['12', 1200],
    ['12,5', 1250],
    ['0,01', 1],
    [' 12,50 € ', 1250],
    ['19,99', 1999],
    ['100000', 10_000_000],
    ['100.000,00', 10_000_000],
  ])('AK-F4-1b „%s“ sind %i Cent', (input, cents) => {
    expect(parseAmount(input)).toEqual({ ok: true, cents });
  });

  it.each(['', '  ', '0', '0,00', '-5', 'abc', '12,', ',50', '1,234.56', '12€50', '1e3', '1'.repeat(30)])(
    'AK-F4-1b „%s“ ergibt eine Meldung mit Beispiel',
    (input) => {
      expect(parseAmount(input)).toEqual({
        ok: false,
        message: 'Gib einen Betrag größer 0 ein, zum Beispiel 12,50.',
      });
    },
  );

  it.each(['12,345', '0.999', '1.2345', '1.234,567', '0,001'])(
    'AK-F4-1b rundet „%s“ nie still',
    (input) => {
      const result = parseAmount(input);
      expect(result).toMatchObject({ ok: false });
      expect(result).toHaveProperty('message', expect.stringContaining('12,50'));
    },
  );

  it('AK-F4-1b fragt bei „1.234“ nach, statt zu raten', () => {
    expect(parseAmount('1.234')).toEqual({
      ok: false,
      message: 'Das ist nicht eindeutig. Schreibe 1.234,00 oder 1234.',
    });
  });

  it('AK-F4-1a lehnt mehr als 10.000.000 Cent ab', () => {
    expect(parseAmount('100000,01')).toMatchObject({ ok: false });
  });

  it('AK-F4-3c schreibt Cent genau aus', () => {
    expect(plain(123456)).toBe('1.234,56 €');
    expect(plain(-5)).toBe('\u22120,05 €');
    expect(amountInput(5)).toBe('0,05');
    expect(amountInput(123456)).toBe('1234,56');
  });
});
