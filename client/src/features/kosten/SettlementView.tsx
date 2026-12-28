/* Ausgleich: Salden, Vorschläge, letzte Zahlungen (US-F5-1, US-F5-2). */
import { useId } from 'react';
import { createPayment, getSettlement, undoPayment } from '../../api/settlement';
import type { Balance, Payment, PersonRef, Settlement, Suggestion } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState, ErrorState, Skeleton } from '../../components/States';
import { useOnDataChange } from '../../lib/changes';
import { formatShortDate } from '../../lib/format';
import { formatEuro } from '../../lib/money';
import { useMember } from '../../lib/session';
import { undoWith, useAction } from '../../lib/useAction';
import { useLoad } from '../../lib/useLoad';
import { useRefreshOnReturn } from '../../lib/useRefreshOnReturn';
import { barValue } from './barValue';

function useName() {
  const { user } = useMember();
  return (person: PersonRef) => (person.id === user.id ? 'Du' : person.name);
}

function balanceText(cents: number, mine: boolean): string {
  if (cents === 0) return 'ausgeglichen';
  if (cents > 0) return `${mine ? 'bekommst' : 'bekommt'} ${formatEuro(cents)}`;
  return `${mine ? 'schuldest' : 'schuldet'} ${formatEuro(-cents)}`;
}

function tone(cents: number): string {
  if (cents === 0) return 'wg-muted';
  return cents > 0 ? 'wg-pos' : 'wg-neg';
}

function Balances({ balances }: { balances: Balance[] }) {
  const { user } = useMember();
  const name = useName();
  const max = Math.max(0, ...balances.map((entry) => Math.abs(entry.balanceCents)));
  return (
    <Card>
      <h2>Salden</h2>
      <ul className="wg-list">
        {balances.map(({ person, balanceCents }) => (
          <li key={person.id} className="wg-balance">
            <Avatar person={person} />
            <div className="wg-balance__body">
              <div className="wg-bar__label">
                <b>{name(person)}</b>
                <span className={tone(balanceCents)}>
                  {balanceText(balanceCents, person.id === user.id)}
                </span>
              </div>
              <div className="wg-diverge" aria-hidden="true">
                <span
                  className={balanceCents < 0 ? 'wg-diverge__minus' : 'wg-diverge__plus'}
                  style={barValue(Math.abs(balanceCents), max)}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** `lastPaymentId` ist der Stand, zu dem die angezeigten Vorschläge gehören. */
function useMarkPaid(lastPaymentId: Settlement['lastPaymentId']) {
  const { run, busy } = useAction();
  const key = ({ from, to }: Suggestion) => `${from.id}-${to.id}`;
  const pay = (suggestion: Suggestion) =>
    run(key(suggestion), async () => {
      const { from, to, amountCents } = suggestion;
      const { payment } = await createPayment({
        fromUserId: from.id,
        toUserId: to.id,
        amountCents,
        lastPaymentId,
      });
      return {
        message: `${from.name} an ${to.name}: ${formatEuro(amountCents)} als bezahlt eingetragen.`,
        undo: undoWith(() => undoPayment(payment.id)),
      };
    });
  return { pay, isBusy: (suggestion: Suggestion) => busy.has(key(suggestion)) };
}

function Transfers({ suggestions, lastPaymentId }: Omit<Settlement, 'balances' | 'payments'>) {
  const name = useName();
  const { pay, isBusy } = useMarkPaid(lastPaymentId);
  const hintId = useId();
  const count = suggestions.length;
  return (
    <div className="wg-stack">
      <p className="wg-muted wg-small">
        {count === 1 ? 'Eine Überweisung reicht' : `${count} Überweisungen reichen`}, dann ist alles
        ausgeglichen.
      </p>
      <ul className="wg-list">
        {suggestions.map((suggestion) => {
          const { from, to, amountCents, canPay } = suggestion;
          return (
            <li key={`${from.id}-${to.id}`} className="wg-transfer">
              <div className="wg-transfer__flow">
                <Avatar person={from} size="small" />
                {name(from)}
                <span aria-hidden="true">→</span>
                <span className="wg-sr-only">an</span>
                <Avatar person={to} size="small" />
                {name(to)}
              </div>
              <span className="wg-transfer__amount">{formatEuro(amountCents)}</span>
              <Button
                small
                variant="secondary"
                busy={isBusy(suggestion)}
                disabled={!canPay}
                aria-label={`Bezahlt: ${name(from)} an ${name(to)}, ${formatEuro(amountCents)}`}
                aria-describedby={canPay ? undefined : hintId}
                onClick={() => void pay(suggestion)}
              >
                Bezahlt
              </Button>
            </li>
          );
        })}
      </ul>
      {suggestions.some((suggestion) => !suggestion.canPay) && (
        <p className="wg-meta" id={hintId}>
          „Bezahlt“ können bei fremden Überweisungen nur die Beteiligten oder Admins wählen.
        </p>
      )}
    </div>
  );
}

function Payments({ payments }: { payments: Payment[] }) {
  const name = useName();
  return (
    <Card>
      <h2>Bisherige Ausgleiche</h2>
      {payments.length === 0 ? (
        <p className="wg-muted">Noch keine Zahlungen eingetragen.</p>
      ) : (
        <ul className="wg-mini">
          {payments.map((payment) => (
            <li key={payment.id}>
              <Avatar person={payment.from} size="small" />
              <div className="wg-item__text">
                <span>
                  <b>{name(payment.from)}</b> an <b>{name(payment.to)}</b>
                </span>
                <span className="wg-meta">{formatShortDate(payment.date)}</span>
              </div>
              <b>{formatEuro(payment.amountCents)}</b>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function SettlementView() {
  const { data, error, loading, reload, refresh } = useLoad(getSettlement);
  useRefreshOnReturn(refresh);
  useOnDataChange(reload);

  if (loading) return <Skeleton />;
  return (
    <>
      {error !== null && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <div className="wg-columns wg-section">
          <Balances balances={data.balances} />
          <Card>
            <h2>Wer schuldet wem?</h2>
            {data.suggestions.length === 0 ? (
              <EmptyState
                icon="check"
                title="Alles ausgeglichen"
                text="Niemand schuldet gerade jemandem etwas."
              />
            ) : (
              <Transfers suggestions={data.suggestions} lastPaymentId={data.lastPaymentId} />
            )}
          </Card>
          <Payments payments={data.payments} />
        </div>
      )}
    </>
  );
}
