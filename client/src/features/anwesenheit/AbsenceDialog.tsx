/* „Abwesenheit eintragen“ (AK-F7-1a, 1b, 2a). */
import { useState } from 'react';
import { createAbsence } from '../../api/absences';
import { RequestError } from '../../api/client';
import type { Id, Member } from '../../api/types';
import { Button } from '../../components/Button';
import { ChoiceField } from '../../components/ChoiceField';
import { Dialog } from '../../components/Dialog';
import { Field, FormAlert } from '../../components/Field';
import { useToast } from '../../components/toastContext';
import { dataChanged } from '../../lib/changes';
import { daysBetween } from '../../lib/format';
import { useMember } from '../../lib/session';
import { staleErrors, useHeldChoice, type HeldChoice } from '../../lib/useHeldChoice';
import { useSubmit, type FieldErrors } from '../../lib/useSubmit';
import { useRefreshWgOnOpen, useWg } from '../../lib/wg';
import { nextWeek, thisWeekend, type Range } from './dates';

const MAX_DAYS = 366;
const REASONS = ['Urlaub', 'Heimfahrt', 'Arbeit', 'Krank'];

type Values = { userId?: string; from: string; to: string; reason: string };

function endError({ from, to }: Range, today: string): string | undefined {
  if (!to) return 'Wähle den letzten Tag, an dem du weg bist.';
  if (from && to < from) return '„Bis“ liegt vor „Von“. Wähle den Tag von „Von“ oder einen späteren.';
  if (from && daysBetween(from, to) >= MAX_DAYS) {
    return `Höchstens ${MAX_DAYS} Tage auf einmal. Wähle ein früheres Ende.`;
  }
  return to < today ? 'Dieser Zeitraum ist schon vorbei. Wähle ein Ende ab heute.' : undefined;
}

function validate(values: Range, today: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.from) errors.from = 'Wähle den ersten Tag, an dem du weg bist.';
  const end = endError(values, today);
  if (end) errors.to = end;
  return errors;
}

function doneMessage(count: number): string {
  if (count === 0) return 'Eingetragen. Keine Aufgabe musste neu verteilt werden.';
  if (count === 1) return 'Eingetragen. Eine Aufgabe wurde neu verteilt.';
  return `Eingetragen. ${count} Aufgaben wurden neu verteilt.`;
}

/** 404 beim Eintragen für andere: Die Person ist inzwischen nicht mehr in der WG. */
function gone(error: unknown): unknown {
  if (!(error instanceof RequestError && error.status === 404)) return error;
  const message = 'Diese Person ist nicht mehr in der WG. Wähle neu.';
  return new RequestError(error.status, error.code, message);
}

function QuickRanges({ today, range, onPick }: { today: string; range: Range; onPick: (r: Range) => void }) {
  const options = [
    ['Dieses Wochenende', thisWeekend(today)],
    ['Nächste Woche', nextWeek(today)],
  ] as const;
  return (
    <div className="wg-chips" role="group" aria-label="Schnellwahl">
      {options.map(([label, value]) => (
        <button
          key={label}
          type="button"
          className="wg-filter"
          aria-pressed={value.from === range.from && value.to === range.to}
          onClick={() => onPick(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function ReasonField({ error }: { error?: string }) {
  const [reason, setReason] = useState('');
  return (
    <>
      <Field
        label="Grund (freiwillig)"
        name="reason"
        maxLength={40}
        autoComplete="off"
        placeholder="Abwesend"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        error={error}
      />
      <div className="wg-chips" role="group" aria-label="Vorschläge für den Grund">
        {REASONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            className="wg-filter"
            aria-pressed={reason === suggestion}
            onClick={() => setReason(suggestion)}
          >
            {suggestion}
          </button>
        ))}
      </div>
    </>
  );
}

interface FormProps {
  today: string;
  /** Nur Admins wählen, für wen. */
  who: HeldChoice | null;
  onClose: () => void;
}

function AbsenceForm({ today, who, onClose }: FormProps) {
  const { user } = useMember();
  const showToast = useToast();
  const { refresh } = useWg();
  const [range, setRange] = useState<Range>({ from: today, to: today });
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate: (values) => ({
      ...(who && staleErrors({ userId: who })),
      ...validate(values, today),
    }),
    send: async ({ userId, from, to, reason }) => {
      const other: Id | undefined = userId && Number(userId) !== user.id ? Number(userId) : undefined;
      const input = {
        ...(other && { userId: other }),
        from,
        to,
        ...(reason.trim() && { reason: reason.trim() }),
      };
      const { reassignedCount } = await createAbsence(input).catch((error: unknown) => {
        if (!other) throw error;
        // Die neue Mitgliederliste markiert die Wahl als nicht mehr verfügbar.
        refresh();
        throw gone(error);
      });
      onClose();
      showToast({ message: doneMessage(reassignedCount) });
      dataChanged();
    },
  });

  return (
    <form className="wg-form" ref={formRef} onSubmit={onSubmit} noValidate>
      {who && (
        <ChoiceField label="Wer?" name="userId" choice={who} error={fieldErrors.userId} data-autofocus />
      )}
      <QuickRanges today={today} range={range} onPick={setRange} />
      <div className="wg-fields">
        <Field
          label="Von"
          type="date"
          name="from"
          value={range.from}
          onChange={(event) => setRange({ ...range, from: event.target.value })}
          error={fieldErrors.from}
          data-autofocus={who ? undefined : true}
        />
        <Field
          label="Bis"
          type="date"
          name="to"
          min={range.from > today ? range.from : today}
          value={range.to}
          onChange={(event) => setRange({ ...range, to: event.target.value })}
          error={fieldErrors.to}
        />
      </div>
      <ReasonField error={fieldErrors.reason} />
      <p className="wg-muted wg-small">
        Aufgaben, die in dieser Zeit fällig werden, gehen an die anderen.
      </p>
      <FormAlert message={formError} />
      <div className="wg-dialog__actions">
        <Button variant="ghost" onClick={onClose}>
          Abbrechen
        </Button>
        <Button type="submit" busy={busy}>
          Eintragen
        </Button>
      </div>
    </form>
  );
}

function AdminForm({ members, ...props }: Omit<FormProps, 'who'> & { members: Member[] }) {
  const { user } = useMember();
  const options = members.map((member) => ({
    value: String(member.id),
    label: member.id === user.id ? `${member.name} (du)` : member.name,
  }));
  const who = useHeldChoice(options, String(user.id), 'Diese Person');
  return <AbsenceForm who={who} {...props} />;
}

/** Die Seite öffnet ihn erst, wenn die WG geladen ist. */
export function AbsenceDialog({ today, onClose }: { today: string; onClose: () => void }) {
  const { isAdmin } = useMember();
  const { wg } = useWg();
  useRefreshWgOnOpen();
  return (
    <Dialog title="Abwesenheit eintragen" onClose={onClose}>
      {isAdmin && wg ? (
        <AdminForm members={wg.members} today={today} onClose={onClose} />
      ) : (
        <AbsenceForm who={null} today={today} onClose={onClose} />
      )}
    </Dialog>
  );
}
