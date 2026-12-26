import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { RequestError } from '../api/client';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ErrorState, Loading } from '../components/States';
import { ToastProvider } from '../components/ToastProvider';
import { SessionProvider, useSession } from '../lib/session';
import { AppShell } from './AppShell';
import { AREAS } from './areas';

const AuthPage = lazy(() => import('../features/auth/AuthPage'));
const OnboardingPage = lazy(() => import('../features/onboarding/OnboardingPage'));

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
          <Route path="*" element={<Navigate to="/anmelden" replace />} />
        </Routes>
      );
    case 'noWg':
      return (
        <Routes>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="*" element={<Navigate to="/onboarding" replace />} />
        </Routes>
      );
    case 'ready':
      return <AppShell areas={AREAS} />;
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
