/* Wer ist wann nicht da? (US-F7-1, US-F7-2) */
import { useState } from 'react';
import { deleteAbsence, getAbsences, restoreAbsence } from '../../api/absences';
import { RequestError } from '../../api/client';
import type { Absence, AbsenceList as Absences } from '../../api/types';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../../components/States';
import { useToast } from '../../components/toastContext';
import { dataChanged, useOnDataChange } from '../../lib/changes';
import { formatRange } from '../../lib/format';
import { conflictMessage, undoWith } from '../../lib/useAction';
import { useKeepFocus } from '../../lib/useKeepFocus';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { useWg } from '../../lib/wg';
import { AbsenceDialog } from './AbsenceDialog';
import { AbsenceList } from './AbsenceList';
import { Timeline } from './Timeline';

function useRemoveAbsence() {
  const showToast = useToast();
  return async (absence: Absence) => {
    try {
      await deleteAbsence(absence.id);
      showToast({
        message: 'Abwesenheit gelöscht.',
        undo: undoWith(() => restoreAbsence(absence.id)),
      });
    } catch (error) {
      if (!(error instanceof RequestError && error.status === 404)) throw error;
      showToast({ message: conflictMessage(error) });
    }
    dataChanged();
  };
}

interface RemoveProps {
  absence: Absence;
  today: string;
  onClose: () => void;
}

function RemoveDialog({ absence, today, onClose }: RemoveProps) {
  const remove = useRemoveAbsence();
  const { person, reason, from, to } = absence;
  return (
    <ConfirmDialog
      title="Abwesenheit löschen?"
      text={`„${reason}“ von ${person.name} (${formatRange(from, to, today)}) verschwindet. Schon neu verteilte Aufgaben bleiben, wo sie sind.`}
      confirmLabel="Löschen"
      onConfirm={() => remove(absence)}
      onClose={onClose}
    />
  );
}

type Open = { kind: 'create' } | { kind: 'remove'; absence: Absence } | null;

function Entered({ data, onRemove }: { data: Absences; onRemove: (absence: Absence) => void }) {
  return (
    <section className="wg-section wg-absences">
      <div className="wg-section-head">
        <h2>Eingetragen</h2>
      </div>
      {data.absences.length === 0 ? (
        <EmptyState
          title="Alle sind da"
          text="Trag ein, wann du weg bist. Dann plant die WG ohne dich."
        />
      ) : (
        <AbsenceList absences={data.absences} today={data.today} onRemove={onRemove} />
      )}
    </section>
  );
}

/** Übersicht und Liste. */
function Entries(props: { data: Absences; onRemove: (absence: Absence) => void }) {
  const { wg } = useWg();
  const { today, absences } = props.data;
  return (
    <>
      {wg ? <Timeline today={today} members={wg.members} absences={absences} /> : <Skeleton />}
      <Entered {...props} />
    </>
  );
}

export default function AnwesenheitPage() {
  const { data, error, loading, reload, refresh } = useLoad(getAbsences);
  const { wg } = useWg();
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);
  useKeepFocus();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const ready = data !== null && wg !== null;

  return (
    <>
      <PageHeader
        title="Anwesenheit"
        text="Wer weg ist, bekommt in dieser Zeit keine Aufgaben."
        backToMore
        actions={
          /* Kurz, damit er am Handy neben der Überschrift steht. */
          <Button
            aria-label="Abwesenheit eintragen"
            disabled={!ready}
            onClick={() => setOpen({ kind: 'create' })}
          >
            Eintragen
          </Button>
        }
      />
      {loading && <Skeleton />}
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && <Entries data={data} onRemove={(absence) => setOpen({ kind: 'remove', absence })} />}
      {open?.kind === 'create' && ready && <AbsenceDialog today={data.today} onClose={close} />}
      {open?.kind === 'remove' && data && (
        <RemoveDialog absence={open.absence} today={data.today} onClose={close} />
      )}
    </>
  );
}
