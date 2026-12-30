/*
 * Beim Start gleichzeitig anfordern, was diese Adresse sicher braucht, statt nacheinander:
 * Code der Seite, Daten und Küchenfoto laufen neben der Anmeldeprüfung.
 */
import { requestEarly, type PathWith } from '../api/client';
import { preload } from '../lib/preloadable';
import { wasSignedIn } from '../lib/traces';
import heroNarrow from '../styles/fotos/kueche-breit-900.webp';
import heroWide from '../styles/fotos/kueche-breit-1560.webp';
import brandWide from '../styles/fotos/kueche-hoch-1600.webp';
import brandNarrow from '../styles/fotos/kueche-hoch-900.webp';
import { AREAS, loadAuthPage, preloadArea, type Area } from './areas';

/* Dieselben Abfragen wie im CSS (plan.css, konto.css), sonst lädt das Foto doppelt. */
export const PHOTOS = {
  hero: {
    narrowWhen: '(max-width: 480px) and (max-resolution: 1dppx)',
    narrow: heroNarrow,
    wide: heroWide,
  },
  brand: {
    narrowWhen: '(max-width: 480px) and (max-resolution: 1.5dppx)',
    narrow: brandNarrow,
    wide: brandWide,
  },
};

const AUTH_PATHS = ['/anmelden', '/registrieren'];

function preloadPhoto({ narrowWhen, narrow, wide }: typeof PHOTOS.hero): void {
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.href = window.matchMedia?.(narrowWhen).matches ? narrow : wide;
  document.head.append(link);
}

/** Wer zuletzt angemeldet war, bekommt die Seite samt Daten und Foto. */
function startSignedIn(area: Area): void {
  const paths: PathWith<'get'>[] = ['/api/wg', '/api/overview', ...(area.data ?? [])];
  paths.forEach(requestEarly);
  preloadArea(area);
  if (area.path === '/') preloadPhoto(PHOTOS.hero);
}

/** Alle anderen landen bei der Anmeldung. */
function startSignedOut(pathname: string, area: Area | undefined): void {
  const auth = AUTH_PATHS.includes(pathname);
  if (area) preloadArea(area);
  if (auth || area) preload(loadAuthPage).catch(() => {});
  // Ohne Merker ist „/“ offen: Angemeldet wäre es das eine Foto, sonst das andere.
  if (auth) preloadPhoto(PHOTOS.brand);
}

/*
 * Die Anmeldeprüfung zuerst: Der Browser hat nur sechs Verbindungen zum Server, sonst stellte sie
 * sich hinter den Code der Seite.
 */
export function startEarly(pathname: string): void {
  const area = AREAS.find((candidate) => candidate.path === pathname);
  requestEarly('/api/auth/me');
  if (!wasSignedIn()) startSignedOut(pathname, area);
  else if (area) startSignedIn(area);
}
