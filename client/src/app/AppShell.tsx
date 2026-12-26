/* Rahmen für angemeldete Bildschirme: Navigation, Kopfzeile, Inhalt. */
import { lazy, Suspense, useEffect, useMemo, useRef, type ComponentType } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { getOverview } from '../api/overview';
import { getWg } from '../api/wg';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Icon } from '../components/Icons';
import { ErrorState, Skeleton } from '../components/States';
import { ThemeButton } from '../components/ThemeButton';
import { onDataChange } from '../lib/changes';
import { setRequestCounts } from '../lib/counts';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import { useLoad } from '../lib/useLoad';
import { WgContext } from '../lib/wg';
import type { Area } from './areas';
import { Navigation } from './Navigation';

type Page = { area: Area; Component: ComponentType };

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
  useEffect(() => {
    if (pathname === '/') return;
    let current = true;
    const sync = () =>
      void getOverview().then(
        (data) => current && setRequestCounts(data.counts),
        // Fehlt der Server, meldet das schon die Seite; die alten Zähler bleiben stehen.
        () => {},
      );
    sync();
    const stop = onDataChange(sync);
    return () => {
      current = false;
      stop();
    };
  }, [pathname]);
}

export function AppShell({ areas }: { areas: readonly Area[] }) {
  const pages = useMemo<Page[]>(
    () => areas.flatMap((area) => (area.load ? [{ area, Component: lazy(area.load) }] : [])),
    [areas],
  );
  const shown = useMemo(() => pages.map((page) => page.area), [pages]);
  const { pathname } = useLocation();
  const current = shown.find((area) => area.path === pathname);
  const main = useFocusOnNavigation(pathname);
  const { data: wg, error: wgError, reload } = useLoad(getWg);
  useRequestCountSync(pathname);
  const wgData = useMemo(() => ({ wg, reload }), [wg, reload]);
  const wgName = wg?.name ?? '';

  useDocumentTitle(current?.label ?? 'WG-Planer');
  // Beim Verlassen der App (Abmelden, keine WG) gehören die Zähler niemandem mehr.
  useEffect(() => () => setRequestCounts(), []);

  return (
    <WgContext.Provider value={wgData}>
      <div className="wg-app">
        <a className="wg-skip" href="#inhalt">
          Zum Inhalt springen
        </a>
        <Navigation areas={shown} wgName={wgName} />
        <div className="wg-app__col">
          <header className="wg-top">
            <span className="wg-logo">
              <Icon name="wg" />
            </span>
            <span className="wg-top__title">{wgName || 'WG-Planer'}</span>
            <ThemeButton />
          </header>
          <main className="wg-main" id="inhalt" tabIndex={-1} ref={main}>
            <div className={current?.narrow ? 'wg-page wg-page--narrow' : 'wg-page'}>
              {wgError !== null && <ErrorState error={wgError} onRetry={reload} />}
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
            </div>
          </main>
        </div>
      </div>
    </WgContext.Provider>
  );
}
