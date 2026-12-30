/* Rahmen für angemeldete Bildschirme: Navigation, Kopfzeile, Inhalt. */
import { Suspense, useCallback, useEffect, useMemo, useRef, type ComponentType, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { getOverview } from '../api/overview';
import type { Wg } from '../api/types';
import { getWg } from '../api/wg';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ErrorState, Skeleton } from '../components/States';
import { ThemeButton } from '../components/ThemeButton';
import { onDataChange } from '../lib/changes';
import { setRequestCounts } from '../lib/counts';
import { whenIdle } from '../lib/idle';
import { preloadable } from '../lib/preloadable';
import { useMember, useSession } from '../lib/session';
import { useStalePage } from '../lib/stalePage';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { useLoad } from '../lib/useLoad';
import { useRefreshOnReturn } from '../lib/useRefreshOnReturn';
import { WgContext } from '../lib/wg';
import { preloadArea, type Area } from './areas';
import { Navigation } from './Navigation';

type Page = { area: Area; Component: ComponentType };

/** Erst wenn die erste Seite steht: Sonst bremst das Vorabladen ihre Daten und ihr Foto. */
const PRELOAD_AFTER_MS = 2000;

/** Die übrigen Bereiche stehen beim ersten Antippen dann ohne Warten auf ihren Code da. */
function usePreloadAreas(areas: readonly Area[]) {
  useEffect(() => whenIdle(() => areas.forEach(preloadArea), PRELOAD_AFTER_MS), [areas]);
}

/** Nach einem Seitenwechsel Fokus auf den Inhalt, damit Tastatur und Screenreader dort weitermachen. */
function useFocusOnNavigation(pathname: string) {
  const main = useRef<HTMLElement>(null);
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    main.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return main;
}

/** „Mein Plan“ meldet die Zähler selbst; auf allen anderen Seiten lädt sie der Rahmen. */
function useRequestCountSync(pathname: string) {
  // Nur die neueste Antwort zählt; nach dem Verlassen (Abmelden) keine mehr.
  const latest = useRef(0);
  const sync = useCallback(() => {
    if (pathname === '/') return;
    const mine = ++latest.current;
    void getOverview().then(
      (data) => mine === latest.current && setRequestCounts(data.counts),
      // Fehlt der Server, meldet das schon die Seite; die alten Zähler bleiben stehen.
      () => {},
    );
  }, [pathname]);
  useEffect(() => {
    sync();
    const stop = onDataChange(sync);
    return () => {
      latest.current += 1;
      stop();
    };
  }, [sync]);
  useRefreshOnReturn(sync);
}

/** Wer in der WG ist, ändern auch andere: beim Bereichswechsel und bei der Rückkehr nachladen. */
function useCurrentWg(pathname: string) {
  const { data: wg, error, reload, refresh } = useLoad(getWg);
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    refresh();
  }, [pathname, refresh]);
  useRefreshOnReturn(refresh);
  const data = useMemo(() => ({ wg, reload, refresh }), [wg, reload, refresh]);
  return { data, error };
}

/** Die Rolle ändern auch andere (zum Admin gemacht, letzter Admin gegangen). */
function useRoleSync(wg: Wg | null) {
  const { user } = useMember();
  const { setRole } = useSession();
  const role = wg?.members.find((member) => member.id === user.id)?.role;
  useEffect(() => {
    if (role) setRole(role);
  }, [role, setRole]);
}

/*
 * Der Seitenbereich samt Hinweis. Eigene Komponente, damit Sperren und Freigeben nicht die ganze
 * Seite neu zeichnen. Der Hinweis steht außerhalb des Gesperrten, sonst liest ihn niemand vor, und
 * sein Bereich ist immer da: Neu eingefügte Bereiche sagen Screenreader oft nicht an.
 */
function PageArea(props: { narrow?: boolean; pathname: string; children: ReactNode }) {
  const { ref, busy, slow } = useStalePage(props.pathname);
  return (
    <>
      <div
        className={props.narrow ? 'wg-page wg-page--narrow' : 'wg-page'}
        ref={ref}
        inert={busy}
        aria-busy={busy || undefined}
      >
        {props.children}
      </div>
      <div className="wg-stale-hint" aria-live="polite">
        {slow && (
          <p>
            <span className="wg-spinner" aria-hidden="true" />
            Lädt …
          </p>
        )}
      </div>
    </>
  );
}

export function AppShell({ areas }: { areas: readonly Area[] }) {
  const pages = useMemo<Page[]>(
    () =>
      areas.flatMap((area) => (area.load ? [{ area, Component: preloadable(area.load) }] : [])),
    [areas],
  );
  const shown = useMemo(() => pages.map((page) => page.area), [pages]);
  const { pathname } = useLocation();
  const current = shown.find((area) => area.path === pathname);
  const main = useFocusOnNavigation(pathname);
  const { data: wgData, error: wgError } = useCurrentWg(pathname);
  useRequestCountSync(pathname);
  useRoleSync(wgData.wg);
  usePreloadAreas(shown);
  const wgName = wgData.wg?.name ?? '';

  useDocumentTitle(current?.label ?? 'WG-Planer');
  // Beim Verlassen der App (Abmelden, keine WG) gehören die Zähler niemandem mehr.
  useEffect(() => () => setRequestCounts(), []);

  return (
    <WgContext.Provider value={wgData}>
      <div className="wg-app">
        <a className="wg-skip" href="#inhalt">
          Zum Inhalt springen
        </a>
        <Navigation areas={shown} />
        <div className="wg-app__col">
          <header className="wg-top">
            <span className="wg-top__title">{wgName || 'WG-Planer'}</span>
            <ThemeButton />
          </header>
          <main className="wg-main" id="inhalt" tabIndex={-1} ref={main}>
            <PageArea narrow={current?.narrow} pathname={pathname}>
              {wgError !== null && <ErrorState error={wgError} onRetry={wgData.reload} />}
              <ErrorBoundary key={pathname}>
                <Suspense fallback={<Skeleton />}>
                  <Routes>
                    {pages.map(({ area, Component }) => (
                      <Route key={area.id} path={area.path} element={<Component />} />
                    ))}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </PageArea>
          </main>
        </div>
      </div>
    </WgContext.Provider>
  );
}
