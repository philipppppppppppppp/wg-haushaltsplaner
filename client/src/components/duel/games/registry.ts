/*
 * Alle Spiele, die es im Duell gibt. Ein neues Minispiel braucht hier einen Eintrag (und sein
 * Regelwerk in spiele/): Seite, Dialoge und Spielrahmen kommen von selbst.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { MiniGameId } from '../../../api/types';
import kasten from './setzkasten/bilder/kasten.webp';
import steine from './setzkasten/bilder/steine.webp';
import tisch from './setzkasten/bilder/tisch.webp';
import setzkastenPhoto from './setzkasten/bilder/vorschau.webp';
import sspPhoto from './ssp/bilder/vorschau.webp';
import type { GameProps } from './types';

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

function preloadImages(sources: readonly string[]): void {
  for (const source of sources) new Image().src = source;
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
    preload: () => {
      // Schlägt das fehl, meldet es der Spielrahmen beim Öffnen.
      loadSetzkasten().catch(() => {});
      preloadImages([tisch, kasten, steine]);
    },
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
