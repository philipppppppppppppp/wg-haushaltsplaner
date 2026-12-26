/* Gemeinsame Bausteine, die #12 bis #18 benutzen. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { RequestError } from '../api/client';
import { Avatar, AvatarPair } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { ConfirmDialog } from './ConfirmDialog';
import { ErrorBoundary } from './ErrorBoundary';
import { SelectField, TextAreaField } from './Field';
import { PageHeader } from './PageHeader';
import { EmptyState, ErrorState, Skeleton } from './States';
import { useToast, type ToastMessage } from './toastContext';
import { PLAIN_MS, ToastProvider, UNDO_MS } from './ToastProvider';

function DialogHost({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Löschen …</Button>
      {open && (
        <ConfirmDialog
          title="Aufgabe löschen?"
          text="Sie verschwindet aus dem Plan."
          confirmLabel="Löschen"
          onConfirm={onConfirm}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

describe('Dialog und Bestätigung', () => {
  it('AK-M-1c wählt „Abbrechen“ vor, schließt mit Escape und gibt den Fokus zurück', async () => {
    const actor = userEvent.setup();
    const onConfirm = vi.fn();
    render(<DialogHost onConfirm={onConfirm} />);
    const opener = screen.getByRole('button', { name: 'Löschen …' });
    await actor.click(opener);
    expect(screen.getByRole('dialog', { name: 'Aufgabe löschen?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus();
    await actor.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('zeigt Fehler im Dialog und schließt erst nach Erfolg', async () => {
    const actor = userEvent.setup();
    const onConfirm = vi
      .fn()
      .mockRejectedValueOnce(new RequestError(403, 'NUR_ADMIN', 'Das dürfen nur Admins.'))
      .mockResolvedValueOnce(undefined);
    render(<DialogHost onConfirm={onConfirm} />);
    await actor.click(screen.getByRole('button', { name: 'Löschen …' }));
    await actor.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Das dürfen nur Admins.');
    await actor.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('schließt auch, wenn der Browser ohne „cancel“ schließt', async () => {
    const actor = userEvent.setup();
    render(<DialogHost onConfirm={vi.fn()} />);
    await actor.click(screen.getByRole('button', { name: 'Löschen …' }));
    const dialog = screen.getByRole<HTMLDialogElement>('dialog');
    fireEvent(dialog, new Event('close'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    dialog.removeAttribute('open');
    fireEvent(dialog, new Event('close'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

function ToastButton({ toast }: { toast: ToastMessage }) {
  const show = useToast();
  return <Button onClick={() => show(toast)}>Melden</Button>;
}

function renderToast(toast: ToastMessage) {
  render(
    <ToastProvider>
      <ToastButton toast={toast} />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Melden' }));
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('Toast mit Rückgängig', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('bleibt mit „Rückgängig“ mindestens 6 Sekunden, ohne nur 4 (R10)', async () => {
    expect(UNDO_MS).toBeGreaterThanOrEqual(6000);
    renderToast({ message: 'Gelöscht.', undo: vi.fn().mockResolvedValue(undefined) });
    await wait(6000);
    expect(screen.getByText('Gelöscht.')).toBeInTheDocument();
    await wait(UNDO_MS);
    expect(screen.queryByText('Gelöscht.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Melden' }));
  });

  it('ohne Rückgängig verschwindet er nach 4 Sekunden', async () => {
    renderToast({ message: 'Gespeichert.' });
    await wait(PLAIN_MS);
    expect(screen.queryByText('Gespeichert.')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('hält die Zeit an, solange Maus oder Fokus darauf sind, und macht rückgängig', async () => {
    const undo = vi.fn().mockRejectedValue(new RequestError(409, 'RUECKGAENGIG_NICHT_MOEGLICH', 'Rückgängig geht nicht mehr.'));
    renderToast({ message: 'Gelöscht.', undo });
    const button = screen.getByRole('button', { name: 'Rückgängig' });
    fireEvent.mouseEnter(button.parentElement as HTMLElement);
    await wait(UNDO_MS * 2);
    fireEvent.mouseLeave(button.parentElement as HTMLElement);
    fireEvent.focus(button);
    await wait(UNDO_MS * 2);
    expect(screen.getByText('Gelöscht.')).toBeInTheDocument();
    fireEvent.blur(button);
    fireEvent.click(button);
    await wait(0);
    expect(undo).toHaveBeenCalledOnce();
    expect(screen.getByText('Rückgängig geht nicht mehr.')).toBeInTheDocument();
  });
});

const show = (node: ReactNode) => render(<MemoryRouter>{node}</MemoryRouter>);

describe('weitere Bausteine', () => {
  it('AK-M-1d Leer-, Lade- und Fehlerzustand sind benannt', () => {
    const retry = vi.fn();
    show(
      <>
        <EmptyState title="Noch keine Aufgaben" text="Lege die erste an." />
        <Skeleton rows={2} />
        <ErrorState error={new Error('x')} onRetry={retry} />
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Noch keine Aufgaben' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Lädt …');
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(retry).toHaveBeenCalled();
  });

  it('gibt Personen Farbklassen nach ihrer Farbe, Ehemaligen die neutrale', () => {
    const { container } = show(
      <>
        <Avatar person={{ name: 'ben', color: '#b35f0e' }} size="small" />
        <AvatarPair
          first={{ name: 'Ehemaliges Mitglied', color: '#7d8783', former: true }}
          second={{ name: 'Zoe', color: '#000000' }}
        />
      </>,
    );
    const classes = [...container.querySelectorAll('.wg-avatar')].map((node) => node.className);
    expect(classes).toEqual([
      'wg-avatar wg-avatar--small wg-member-2',
      'wg-avatar wg-member-former',
      'wg-avatar wg-member-1',
    ]);
    expect(container).toHaveTextContent('BEZ');
  });

  it('beschriftet Auswahl- und Textfelder und verbindet Fehler', () => {
    show(
      <>
        <SelectField label="Person" error="Wähle eine Person.">
          <option>Ben</option>
        </SelectField>
        <TextAreaField label="Grund" hint="Zum Beispiel Urlaub." />
      </>,
    );
    expect(screen.getByLabelText('Person')).toHaveAccessibleDescription('Wähle eine Person.');
    expect(screen.getByLabelText('Grund')).toHaveAccessibleDescription('Zum Beispiel Urlaub.');
  });

  it('zeigt Seitenkopf mit Zurück, Karte und Chip mit den Klassen des Vertrags', () => {
    const { container } = show(
      <>
        <PageHeader title="Tausch" text="Erklärung" backToMore />
        <Card tone="warn">
          <Chip tone="ok">ok</Chip>
          <Chip>neutral</Chip>
        </Card>
      </>,
    );
    expect(screen.getByRole('link', { name: '‹ Mehr' })).toHaveAttribute('href', '/mehr');
    expect(container.querySelector('.wg-card--warn .wg-chip--ok')).toBeInTheDocument();
  });

  it('die Fehlergrenze fängt Programmfehler ab', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = (): never => {
      throw new Error('kaputt');
    };
    show(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('konnte nicht angezeigt werden');
    expect(screen.getByRole('button', { name: 'Neu laden' })).toBeInTheDocument();
  });
});
