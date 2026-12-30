import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router';
import { RequestError } from '../api/client';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ErrorState, Loading } from '../components/States';
import { ToastProvider } from '../components/ToastProvider';
import { preloadable } from '../lib/preloadable';
import { SessionProvider, useSession } from '../lib/session';
import { AppShell } from './AppShell';
import { AREAS, loadAuthPage } from './areas';

const AuthPage = preloadable(loadAuthPage);
const OnboardingPage = lazy(() => import('../features/onboarding/OnboardingPage'));
const DatenschutzPage = lazy(() => import('../features/datenschutz/DatenschutzPage'));

function StartError({ message }: { message: string }) {
  const { refresh } = useSession();
  return (
    <main className="wg-onboarding">
      <div className="wg-onboarding__box">
        <h1>WG-Planer</h1>
        <ErrorState error={new RequestError(0, 'UNBEKANNT', message)} onRetry={() => void refresh()} />
      </div>
    </main>
  );
}

/*
 * Wie <Navigate replace>, leitet aber auch erneut um, wenn ein noch laufendes history.back()
 * (Spiel geschlossen, siehe useBackGuard) wieder auf der alten Adresse landet, bevor die neue
 * gezeichnet ist. <Navigate> bliebe dabei eingehängt, täte nichts mehr und die Seite leer.
 */
function Redirect({ to }: { to: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    const go = () => void navigate(to, { replace: true });
    go();
    window.addEventListener('popstate', go);
    return () => window.removeEventListener('popstate', go);
  }, [navigate, to]);
  return null;
}

/** Der Anmelde-Zustand entscheidet, welche Bildschirme es gibt. */
function Screens() {
  const { state } = useSession();
  switch (state.status) {
    case 'loading':
      return <Loading label="WG-Planer startet …" />;
    case 'error':
      return <StartError message={state.message} />;
    case 'anonymous':
      return (
        <Routes>
          <Route path="/anmelden" element={<AuthPage />} />
          <Route path="/registrieren" element={<AuthPage register />} />
          <Route path="*" element={<Redirect to="/anmelden" />} />
        </Routes>
      );
    case 'noWg':
      return (
        <Routes>
          <Route path="/onboarding" element={<OnboardingPage key={state.user.id} />} />
          {/* Auskunft und Löschen gehen auch ohne WG (US-D-1, US-D-2). */}
          <Route
            path="/datenschutz"
            element={
              <main className="wg-onboarding">
                <div className="wg-onboarding__box">
                  <DatenschutzPage />
                </div>
              </main>
            }
          />
          <Route path="*" element={<Redirect to="/onboarding" />} />
        </Routes>
      );
    case 'ready':
      // Eine andere Person oder WG beginnt von vorn: nichts Angezeigtes oder Getipptes bleibt.
      return <AppShell key={`${state.user.id}:${state.wg.id}`} areas={AREAS} />;
  }
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ToastProvider>
          <SessionProvider>
            <Suspense fallback={<Loading />}>
              <Screens />
            </Suspense>
          </SessionProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
