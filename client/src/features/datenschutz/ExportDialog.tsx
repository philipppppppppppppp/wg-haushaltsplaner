/* „Meine Daten“: lesbar, kopierbar und als JSON-Datei (AK-D-1a). */
import { useState } from 'react';
import { getAccountExport } from '../../api/account';
import type { AccountExport } from '../../api/types';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { FormAlert } from '../../components/Field';
import { ErrorState, Skeleton } from '../../components/States';
import { useToast } from '../../components/toastContext';
import { useLoad } from '../../lib/useLoad';
import { exportFileName, saveExport } from './download';
import { accountRows, exportSections } from './exportSections';

function Readable({ data }: { data: AccountExport }) {
  return (
    <>
      <dl className="wg-facts">
        {accountRows(data).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {exportSections(data).map(({ title, lines }) => (
        <details className="wg-details" key={title}>
          <summary>
            <span>{title}</span>
            <span className="wg-meta">{lines.length}</span>
          </summary>
          {lines.length === 0 ? (
            <p className="wg-muted wg-small">Keine Einträge.</p>
          ) : (
            <ul>
              {lines.map((line) => (
                <li key={line.id}>{line.text}</li>
              ))}
            </ul>
          )}
        </details>
      ))}
    </>
  );
}

function Content({ data }: { data: AccountExport }) {
  const showToast = useToast();
  const [error, setError] = useState<string | null>(null);
  const json = JSON.stringify(data, null, 2);

  async function copy() {
    try {
      await navigator.clipboard.writeText(json);
      showToast({ message: 'Daten kopiert.' });
    } catch {
      setError('Kopieren ging nicht. Lade stattdessen die Datei.');
    }
  }

  async function save() {
    setError(null);
    try {
      await saveExport(exportFileName(data.exportedAt), json);
    } catch {
      setError('Die Datei ließ sich nicht speichern. Kopiere die Daten stattdessen.');
    }
  }

  return (
    <div className="wg-stack">
      <Readable data={data} />
      <details className="wg-details">
        <summary>
          <span>Als JSON ansehen</span>
        </summary>
        {/* Seitlich Scrollbares muss auch mit der Tastatur erreichbar sein. */}
        {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex */}
        <pre className="wg-json" tabIndex={0} role="region" aria-label="Daten als JSON">
          {json}
        </pre>
      </details>
      <FormAlert message={error} />
      <div className="wg-dialog__actions">
        <Button variant="ghost" onClick={() => void copy()}>
          Kopieren
        </Button>
        <Button onClick={() => void save()}>Als Datei laden</Button>
      </div>
    </div>
  );
}

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const { data, error, loading, reload } = useLoad(getAccountExport);
  return (
    <Dialog title="Meine Daten" onClose={onClose}>
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && <Content data={data} />}
    </Dialog>
  );
}
