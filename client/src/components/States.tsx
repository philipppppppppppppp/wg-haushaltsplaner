/* Lade-, Leer- und Fehlerzustand für jede Datenansicht (AK-M-1d). */
import type { ReactNode } from 'react';
import { errorMessage, RequestError } from '../api/client';
import { Button } from './Button';
import { Icon, type IconName } from './Icons';

export function Loading({ label = 'Lädt …' }: { label?: string }) {
  return (
    <div className="wg-state" role="status">
      <div className="wg-spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="wg-stack" role="status">
      <span className="wg-sr-only">Lädt …</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="wg-skeleton" />
      ))}
    </div>
  );
}

interface EmptyProps {
  title: string;
  /** Erklärt den nächsten Schritt. */
  text: string;
  icon?: IconName;
  action?: ReactNode;
}

export function EmptyState({ title, text, icon = 'plan', action }: EmptyProps) {
  return (
    <div className="wg-card wg-state">
      <div className="wg-state__icon">
        <Icon name={icon} />
      </div>
      <h3>{title}</h3>
      <p className="wg-muted">{text}</p>
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const offline = error instanceof RequestError && error.code === 'NETZ';
  return (
    <div className="wg-card wg-state wg-state--error" role="alert">
      <div className="wg-state__icon">
        <Icon name="offline" />
      </div>
      <h3>{offline ? 'Keine Verbindung zum Server' : 'Das hat nicht geklappt'}</h3>
      <p className="wg-muted">
        {offline ? 'Prüfe dein Netz und versuche es erneut.' : errorMessage(error)}
      </p>
      <Button onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
