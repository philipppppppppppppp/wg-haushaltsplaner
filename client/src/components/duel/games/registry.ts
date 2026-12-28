/*
 * Alle Spiele, die es im Duell gibt. Ein neues Minispiel braucht hier einen Eintrag (und sein
 * Regelwerk in spiele/): Seite, Dialoge und Spielrahmen kommen von selbst.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { MiniGameId } from '../../../api/types';
import brettQuer from './endspiel/bilder/brett-quer.webp';
import brett from './endspiel/bilder/brett.webp';
import figuren from './endspiel/bilder/figuren.webp';
import endspielPhoto from './endspiel/bilder/vorschau.webp';
import fallobstPhoto from './fallobst/bilder/vorschau.webp';
import { SOURCES as fallobstImages } from './fallobst/images';
import kasten from './setzkasten/bilder/kasten.webp';
import steine from './setzkasten/bilder/steine.webp';
import tisch from './setzkasten/bilder/tisch.webp';
import setzkastenPhoto from './setzkasten/bilder/vorschau.webp';
import sspPhoto from './ssp/bilder/vorschau.webp';
import { SOURCES as troedelImages } from './troedelschlacht/images';
import troedelPhoto from './troedelschlacht/bilder/vorschau.webp';
import type { GameProps } from './types';
import ueberschlagPhoto from './ueberschlag/bilder/vorschau.webp';
import { SOURCES as ueberschlagImages } from './ueberschlag/images';

interface Info {
  name: string;
  /** Eine Zeile unter dem Foto. */
  text: string;
  /** 2 bis 4 kurze Sätze. */
  rules: readonly string[];
  /** 4:3, 720 × 540. */
  photo: string;
  photoAlt: string;
}

export interface MiniGameEntry extends Info {
  id: MiniGameId;
  /** Als eigener Chunk geladen, erst beim Spielen. */
  Component: LazyExoticComponent<ComponentType<GameProps>>;
  /** Code und Spielbilder vorab holen, damit der Spielrahmen nicht leer aufgeht. */
  preload?: () => void;
}

/** Schere, Stein, Papier wird im Dialog gewählt, ohne Spielrahmen und ohne Üben. */
interface MovesEntry extends Info {
  id: 'ssp';
  Component?: undefined;
  preload?: undefined;
}

export type GameEntry = MiniGameEntry | MovesEntry;

const loadSetzkasten = () => import('./setzkasten/Setzkasten');
const loadEndspiel = () => import('./endspiel/Endspiel');
const loadFallobst = () => import('./fallobst/Fallobst');
const loadUeberschlag = () => import('./ueberschlag/Ueberschlag');
const loadTroedelschlacht = () => import('./troedelschlacht/Troedelschlacht');

/** Das `preload` eines Spiels: Code und Spielbilder holen. */
function preloading(load: () => Promise<unknown>, images: readonly string[]): () => void {
  return () => {
    // Schlägt das fehl, meldet es der Spielrahmen beim Öffnen.
    load().catch(() => {});
    for (const source of images) new Image().src = source;
  };
}

export const GAMES: readonly GameEntry[] = [
  {
    id: 'setzkasten',
    name: 'Setzkasten',
    text: 'Steine legen, Reihen räumen',
    rules: [
      'Lege die Steine in den Kasten.',
      'Volle Reihen und Spalten werden geräumt.',
      'Nach 30 Teilen oder wenn nichts mehr passt, ist Schluss.',
      'Mehr Punkte gewinnt.',
    ],
    photo: setzkastenPhoto,
    photoAlt: 'Holzkasten mit 8 mal 8 Fächern, teils mit Steinen belegt',
    Component: lazy(loadSetzkasten),
    preload: preloading(loadSetzkasten, [tisch, kasten, steine]),
  },
  {
    id: 'endspiel',
    name: 'Endspiel',
    text: 'Schach, matt in zwölf Zügen',
    rules: [
      'Du spielst Weiß gegen den Rechner und hast zwölf Züge.',
      'Je früher du mattsetzt, desto mehr Punkte gibt es.',
      'Ohne Matt zählt, was du mehr schlägst, als du verlierst, bei Remis die Hälfte.',
      'Bist du selbst matt, gibt es nichts.',
    ],
    photo: endspielPhoto,
    photoAlt: 'Schachfiguren aus Stein auf einem Brett',
    Component: lazy(loadEndspiel),
    // Nur das Brett zum Fenster (quer: breiter als die Fläche unter der Leiste hoch ist). Das
    // andere holt das CSS erst beim Drehen.
    preload: () => {
      const board = window.innerWidth >= window.innerHeight - 64 ? brettQuer : brett;
      preloading(loadEndspiel, [board, figuren])();
    },
  },
  {
    id: 'fallobst',
    name: 'Fallobst',
    text: 'Obst gegen Gartenzwerge',
    rules: [
      'Du hast fünf Schüsse mit der Steinschleuder.',
      'Jeder umgeworfene Zwerg zählt 1000 Punkte, jede Kiste, Dose oder Schachtel 50.',
      'Liegen alle Zwerge, zählt jeder übrige Schuss 500.',
      'Mehr Punkte gewinnt.',
    ],
    photo: fallobstPhoto,
    photoAlt: 'Gartenzwerge auf Kisten und Dosen, davor eine Steinschleuder mit einem Apfel',
    Component: lazy(loadFallobst),
    preload: preloading(loadFallobst, Object.values(fallobstImages)),
  },
  {
    id: 'ueberschlag',
    name: 'Überschlag',
    text: 'Mit dem Holzauto über die Bahn',
    rules: [
      'Halten gibt Gas, in der Luft dreht Halten das Auto.',
      'Fällst du aufs Dach oder in eine Lücke, ist die Fahrt vorbei.',
      'Jeder Zentimeter zählt 1 Punkt, ein Überschlag ab 300. ' +
        'Im Ziel gibt es 500 Punkte, für eine schnelle Fahrt mehr.',
      'Mehr Punkte gewinnt.',
    ],
    photo: ueberschlagPhoto,
    photoAlt: 'Blaues Holzauto auf einer Holzbahn über Büchern und Bauklötzen',
    Component: lazy(loadUeberschlag),
    preload: preloading(loadUeberschlag, Object.values(ueberschlagImages)),
  },
  {
    id: 'troedelschlacht',
    name: 'Trödelschlacht',
    text: 'Figuren gegen Uhren, zwei Minuten',
    rules: [
      'Wähle eine Karte und setze die Figur auf deinen Tisch.',
      'Sie läuft über die Bretter zu den Uhren des Gegners.',
      'Nach zwei Minuten ist Schluss, mit einer Tischuhr sofort.',
      'Umgeworfene und beschädigte Uhren zählen, mehr Punkte gewinnt.',
    ],
    photo: troedelPhoto,
    photoAlt: 'Zwei Holztische mit Uhren und Figuren, verbunden durch zwei Bretter',
    Component: lazy(loadTroedelschlacht),
    preload: preloading(loadTroedelschlacht, Object.values(troedelImages)),
  },
  {
    id: 'ssp',
    name: 'Schere, Stein, Papier',
    text: 'Drei Züge, verdeckt gewählt',
    rules: [
      'Ihr wählt beide drei Züge im Voraus.',
      'Stein schlägt Schere, Schere schlägt Papier, Papier schlägt Stein.',
      'Wer mehr Runden gewinnt, gewinnt das Duell.',
    ],
    photo: sspPhoto,
    photoAlt: 'Schere, Kiesel und zerknittertes Blatt auf einem Holztisch',
  },
];

/** Unbekannt ist ein Spiel, das der Server schon kennt, diese App aber noch nicht. */
export const findGame = (id: string): GameEntry | undefined => GAMES.find((game) => game.id === id);
