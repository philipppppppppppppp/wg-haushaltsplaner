import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const styles = (name: string) => readFileSync(resolve(__dirname, '../styles', name), 'utf8');
const tokens = styles('tokens.css');
const script = readFileSync(resolve(__dirname, '../../public/theme.js'), 'utf8');

function pair(name: string): [string, string] {
  const match = new RegExp(`--wg-${name}:\\s*light-dark\\((#[0-9a-f]{6}),\\s*(#[0-9a-f]{6})\\)`).exec(tokens);
  if (!match) throw new Error(`Token fehlt: ${name}`);
  return [match[1] as string, match[2] as string];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe('gespeicherte Darstellung vor dem ersten Bild', () => {
  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    ['unsinn', undefined],
  ])('AK-M-2a setzt data-theme aus dem Speicherwert %s', (stored, expected) => {
    localStorage.setItem('wg.theme', stored);
    new Function(script)();
    expect(document.documentElement.dataset.theme).toBe(expected);
  });
});

describe('Kontrast und Tippziele aus den Tokens', () => {
  it.each([
    ['ink', 'bg'],
    ['ink', 'surface'],
    ['muted', 'bg'],
    ['muted', 'surface'],
    ['on-primary', 'primary'],
    ['bad', 'surface'],
  ])('AK-M-2b %s auf %s erreicht 4,5:1 in Hell und Dunkel', (text, background) => {
    const foreground = pair(text);
    const behind = pair(background);
    expect(ratio(foreground[0], behind[0])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(foreground[1], behind[1])).toBeGreaterThanOrEqual(4.5);
  });

  it('AK-M-1b Tippziele sind mindestens 44 px groß', () => {
    expect(tokens).toMatch(/--wg-tap:\s*44px/);
    expect(styles('components.css')).toMatch(/min-height:\s*var\(--wg-tap\)/);
  });
});
