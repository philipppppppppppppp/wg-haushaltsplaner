/*
 * Alle Bereiche der App, in der Reihenfolge der Navigation (wie im Prototyp).
 * Angezeigt und erreichbar ist ein Bereich erst, wenn er `load` hat: Spätere Issues ergänzen
 * bei ihrem Eintrag nur diese eine Zeile.
 */
import type { ComponentType } from 'react';
import type { PathWith } from '../api/client';
import type { IconName } from '../components/Icons';
import type { RequestCounts } from '../lib/counts';
import { preload } from '../lib/preloadable';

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
  /** Icon in der Navigation. */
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
  /** Was die Seite als Erstes abfragt; wird beim Start vorab angefordert (app/start.ts). */
  data?: readonly PathWith<'get'>[];
}

export const loadAuthPage = () => import('../features/auth/AuthPage');

/** Schlägt das fehl, meldet es erst das Öffnen. */
export function preloadArea(area: Area): void {
  if (area.load) void preload(area.load).catch(() => {});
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
    icon: 'list',
    placement: 'main',
    load: () => import('../features/wg-plan/WgPlanPage'),
    data: ['/api/tasks'],
  },
  {
    id: 'kosten',
    path: '/kosten',
    label: 'Kosten',
    icon: 'card',
    placement: 'main',
    load: () => import('../features/kosten/KostenPage'),
    data: ['/api/expense-stats', '/api/expenses'],
  },
  {
    id: 'einkauf',
    path: '/einkauf',
    label: 'Einkauf',
    icon: 'bag',
    placement: 'main',
    narrow: true,
    load: () => import('../features/einkauf/EinkaufPage'),
    data: ['/api/shopping'],
  },
  {
    id: 'anwesenheit',
    path: '/anwesenheit',
    label: 'Anwesenheit',
    icon: 'calendar',
    placement: 'extra',
    description: 'Wer ist wann nicht da?',
    load: () => import('../features/anwesenheit/AnwesenheitPage'),
    data: ['/api/absences'],
  },
  {
    id: 'duelle',
    path: '/duelle',
    label: 'Duelle',
    icon: 'duel',
    placement: 'extra',
    description: 'Spiele um Aufgaben',
    narrow: true,
    badge: (c) => c.incomingDuels,
    load: () => import('../features/duelle/DuellePage'),
    data: ['/api/duels', '/api/tasks'],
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
    data: ['/api/swaps', '/api/tasks'],
  },
  {
    id: 'datenschutz',
    path: '/datenschutz',
    label: 'Datenschutz',
    icon: 'lock',
    placement: 'sub',
    narrow: true,
    load: () => import('../features/datenschutz/DatenschutzPage'),
  },
  {
    id: 'mehr',
    path: '/mehr',
    label: 'Mehr',
    icon: 'more',
    placement: 'main',
    load: () => import('../features/mehr/MehrPage'),
  },
];
