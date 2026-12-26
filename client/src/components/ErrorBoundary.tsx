import { Component, type ReactNode } from 'react';
import { Button } from './Button';
import { Icon } from './Icons';

/** Fängt Programmfehler beim Anzeigen ab, auch wenn ein Seitenteil nicht geladen werden kann. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="wg-card wg-state wg-state--error" role="alert">
        <div className="wg-state__icon">
          <Icon name="offline" />
        </div>
        <h2>Diese Seite konnte nicht angezeigt werden</h2>
        <p className="wg-muted">Lade die App neu. Hilft das nicht, prüfe dein Netz.</p>
        <Button onClick={() => window.location.reload()}>Neu laden</Button>
      </div>
    );
  }
}
