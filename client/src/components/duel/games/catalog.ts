/*
 * Name und kleines Foto je Spiel: Mehr braucht eine offene Herausforderung nicht. Regeln, Code und
 * Spielbilder stehen in registry.ts und laden erst mit den Dialogen und auf „Duelle“.
 */
import endspielPhoto from './endspiel/bilder/vorschau.avif';
import fallobstPhoto from './fallobst/bilder/vorschau.avif';
import setzkastenPhoto from './setzkasten/bilder/vorschau.avif';
import sspPhoto from './ssp/bilder/vorschau.avif';
import troedelPhoto from './troedelschlacht/bilder/vorschau.avif';
import ueberschlagPhoto from './ueberschlag/bilder/vorschau.avif';

export const CATALOG = {
  setzkasten: { name: 'Setzkasten', photo: setzkastenPhoto },
  endspiel: { name: 'Endspiel', photo: endspielPhoto },
  fallobst: { name: 'Fallobst', photo: fallobstPhoto },
  ueberschlag: { name: 'Überschlag', photo: ueberschlagPhoto },
  troedelschlacht: { name: 'Trödelschlacht', photo: troedelPhoto },
  ssp: { name: 'Schere, Stein, Papier', photo: sspPhoto },
};

/** Unbekannt ist ein Spiel, das der Server schon kennt, diese App aber noch nicht. */
export const findInCatalog = (id: string) =>
  Object.hasOwn(CATALOG, id) ? CATALOG[id as keyof typeof CATALOG] : undefined;
