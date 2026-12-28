/*
 * Maße aus bilder/masse.json. Zwei Brettbilder (hoch und quer) im selben Maßstab; welches gilt,
 * entscheidet spiele.css. Figuren liegen in Feldern des Bretts, also unabhängig vom Bild.
 */
import type { CSSProperties } from 'react';
import { fileOf, rankOf } from 'spiele/endspiel';
import masse from './bilder/masse.json';

const { zelle, fuss, feldbreitePx } = masse.figuren;

const percent = (value: number) => `${(value * 100).toFixed(4)}%`;

/** Lage der Felder in beiden Bildern als CSS-Variablen. */
export function boardVariables(): Record<string, string> {
  const of = (name: 'hoch' | 'quer', bild: typeof masse.quer) => ({
    [`--${name}-x`]: percent(bild.ursprung[0]!),
    [`--${name}-y`]: percent(bild.ursprung[1]!),
    [`--${name}-w`]: percent(bild.spalte[0]! * 8),
    [`--${name}-h`]: percent(bild.reihe[1]! * 8),
  });
  return { ...of('hoch', masse.brett), ...of('quer', masse.quer) };
}

/** Größe einer Figurenzelle und ihr Fußpunkt, in Anteilen der Brettbreite. */
export const SPRITE = {
  '--figur-breit': percent(zelle[0]! / feldbreitePx / 8),
  '--fuss-x': percent(-fuss[0]! / zelle[0]!),
  '--fuss-y': percent(-fuss[1]! / zelle[1]!),
  aspectRatio: `${zelle[0]} / ${zelle[1]}`,
} as CSSProperties;

/** Spalte im Figurenblatt: König, Dame, Turm, Läufer, Springer, Bauer. */
const COLUMN = [0, 5, 4, 3, 2, 1, 0];

export const sheetPosition = (piece: number) =>
  `${COLUMN[Math.abs(piece)]! * 20}% ${piece > 0 ? 0 : 100}%`;

/** Fußpunkt auf die Mitte des Felds; in Anteilen des Bretts, a1 unten links. */
export const atSquare = (square: number): CSSProperties => ({
  left: percent((fileOf(square) + 0.5) / 8),
  top: percent((7.5 - rankOf(square)) / 8),
});

/** So hoch ragt eine stehende Figur über ihre Feldmitte, in Feldhöhen: -, B, S, L, T, D, K. */
const HEIGHT = [0, 0.84, 1.31, 1.27, 1.13, 1.37, 1.39];
/** Halbe Breite des Kopfs in Feldbreiten; daneben bleibt das Feld dahinter sichtbar. */
const HEAD = 0.25;

/**
 * Liegt der Punkt auf der Figur, die auf `square` steht? `x` zählt in Feldbreiten von links,
 * `y` in Feldhöhen von oben. Angehoben (gewählt) ist sie etwas größer und steht höher.
 */
export function onFigure(square: number, piece: number, lifted: boolean, x: number, y: number) {
  const up = 7.5 - rankOf(square) - y;
  const height = HEIGHT[Math.abs(piece)]!;
  const top = lifted ? height * 1.08 + 0.15 : height;
  return up >= 0 && up <= top && Math.abs(x - fileOf(square) - 0.5) <= HEAD;
}
