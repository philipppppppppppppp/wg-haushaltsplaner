/*
 * Alle Bereiche der App, in der Reihenfolge der Navigation (wie im Prototyp).
 * Angezeigt und erreichbar ist ein Bereich erst, wenn er `load` hat: Spätere Issues ergänzen
 * bei ihrem Eintrag nur diese eine Zeile.
 */
import type { ComponentType } from 'react';
import type { IconName } from '../components/Icons';
import type { RequestCounts } from '../lib/counts';

export type AreaId =
  | 'mein-plan'
  | 'wg-plan'
  | 'kosten'
  | 'einkauf'
  | 'anwesenheit'
  | 'duelle'
  | 'tausch'
  | 'datenschutz'
  | 'mehr';

export interface Area {
  id: AreaId;
  path: string;
  /** Beschriftung in der Navigation und Seitentitel. */
  label: string;
  icon: IconName;
  /**
   * main: immer in der Navigation. extra: ab Tablet, am Handy über „Mehr“.
   * sub: nur über „Mehr“ erreichbar.
   */
  placement: 'main' | 'extra' | 'sub';
  /** Kurze Erklärung für das Menü unter „Mehr“. */
  description?: string;
  /** Schmale Spalte (wg-page--narrow). */
  narrow?: boolean;
  badge?: (counts: RequestCounts) => number;
  /** Lädt die Seite erst beim ersten Öffnen. */
  load?: () => Promise<{ default: ComponentType }>;
}

export const AREAS: readonly Area[] = [
  {
    id: 'mein-plan',
    path: '/',
    label: 'Mein Plan',
    icon: 'plan',
    placement: 'main',
    badge: (c) => c.incomingSwaps + c.incomingDuels,
    load: () => import('../features/mein-plan/MeinPlanPage'),
  },
  {
    id: 'wg-plan',
    path: '/wg-plan',
    label: 'WG-Plan',
    icon: 'wg',
    placement: 'main',
    load: () => import('../features/wg-plan/WgPlanPage'),
  },
  {
    id: 'kosten',
    path: '/kosten',
    label: 'Kosten',
    icon: 'kosten',
    placement: 'main',
    load: () => import('../features/kosten/KostenPage'),
  },
  {
    id: 'einkauf',
    path: '/einkauf',
    label: 'Einkauf',
    icon: 'einkauf',
    placement: 'main',
    narrow: true,
    load: () => import('../features/einkauf/EinkaufPage'),
  },
  {
    id: 'anwesenheit',
    path: '/anwesenheit',
    label: 'Anwesenheit',
    icon: 'anw',
    placement: 'extra',
    description: 'Wer ist wann nicht da?',
  },
  {
    id: 'duelle',
    path: '/duelle',
    label: 'Duelle',
    icon: 'duel',
    placement: 'extra',
    description: 'Schere, Stein, Papier um Aufgaben',
    narrow: true,
    badge: (c) => c.incomingDuels,
    load: () => import('../features/duelle/DuellePage'),
  },
  {
    id: 'tausch',
    path: '/tausch',
    label: 'Tausch',
    icon: 'swap',
    placement: 'extra',
    description: 'Aufgaben untereinander tauschen',
    narrow: true,
    badge: (c) => c.incomingSwaps,
    load: () => import('../features/tausch/TauschPage'),
  },
  {
    id: 'datenschutz',
    path: '/datenschutz',
    label: 'Datenschutz',
    icon: 'shield',
    placement: 'sub',
    narrow: true,
  },
  {
    id: 'mehr',
    path: '/mehr',
    label: 'Mehr',
    icon: 'mehr',
    placement: 'main',
    load: () => import('../features/mehr/MehrPage'),
  },
];
