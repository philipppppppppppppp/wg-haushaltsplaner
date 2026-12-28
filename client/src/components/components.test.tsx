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
import { Dialog } from './Dialog';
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

/** Dialog, dessen Formular erst nach dem Laden erscheint; `fail` zeigt vorher „Erneut versuchen“. */
function LateDialog({ state }: { state: 'loading' | 'error' | 'ready' }) {
  const [retried, setRetried] = useState(false);
  const shown = state === 'error' && retried ? 'loading' : state;
  return (
    <Dialog title="Nachladen" onClose={() => {}}>
      {shown === 'loading' && <p>Lädt …</p>}
      {shown === 'error' && <Button onClick={() => setRetried(true)}>Erneut versuchen</Button>}
      {shown === 'ready' && (
        <form>
          <input aria-label="Erstes Feld" data-autofocus />
          <input aria-label="Zweites Feld" />
        </form>
      )}
    </Dialog>
  );
}

describe('Fokus in nachladenden Dialogen (#57)', () => {
  const first = () => screen.getByRole('textbox', { name: 'Erstes Feld' });
  const close = () => screen.getByRole('button', { name: 'Schließen' });
  /** Der MutationObserver meldet erst nach dem Rendern. */
  const arrive = (view: ReturnType<typeof render>) =>
    act(async () => view.rerender(<LateDialog state="ready" />));

  it('#57 setzt den Fokus auf das erste Feld, sobald das Formular erscheint', async () => {
    const view = render(<LateDialog state="loading" />);
    expect(close()).toHaveFocus();
    await arrive(view);
    expect(first()).toHaveFocus();
  });

  it('#57 nimmt nach einem Klick den Fokus nicht weg', async () => {
    const actor = userEvent.setup();
    const view = render(<LateDialog state="loading" />);
    await actor.click(screen.getByText('Lädt …'));
    const before = document.activeElement;
    await arrive(view);
    expect(first()).not.toHaveFocus();
    expect(document.activeElement).toBe(before);
  });

  it('#57 nimmt nach Tab den Fokus nicht weg', async () => {
    const actor = userEvent.setup();
    const view = render(<LateDialog state="loading" />);
    await actor.tab();
    const before = document.activeElement;
    await arrive(view);
    expect(first()).not.toHaveFocus();
    expect(document.activeElement).toBe(before);
  });

  it('#57 lässt den Fokus auch ohne Klick dort, wohin er inzwischen gesetzt wurde', async () => {
    const view = render(
      <>
        <LateDialog state="loading" />
        <button type="button">Woanders</button>
      </>,
    );
    const elsewhere = screen.getByRole('button', { name: 'Woanders' });
    act(() => elsewhere.focus());
    await act(async () =>
      view.rerender(
        <>
          <LateDialog state="ready" />
          <button type="button">Woanders</button>
        </>,
      ),
    );
    expect(elsewhere).toHaveFocus();
  });

  it('#57 geht nach „Erneut versuchen“ ins erste Feld, weil der Knopf verschwunden ist', async () => {
    const actor = userEvent.setup();
    const view = render(<LateDialog state="error" />);
    await actor.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    await arrive(view);
    expect(first()).toHaveFocus();
  });

  it('#57 holt den Fokus nur einmal, nicht bei jeder späteren Änderung', async () => {
    const view = render(<LateDialog state="loading" />);
    await arrive(view);
    act(() => close().focus());
    await act(async () => view.rerender(<LateDialog state="loading" />));
    await arrive(view);
    expect(close()).toHaveFocus();
  });
});

function TwoDialogs({ onConfirm }: { onConfirm: () => Promise<void> }) {
  const [open, setOpen] = useState<'first' | 'second' | null>('first');
  return (
    <>
      <Button onClick={() => setOpen('second')}>Zweiten öffnen</Button>
      {open === 'first' && (
        <ConfirmDialog title="Erster?" text="." confirmLabel="Los" onConfirm={onConfirm} onClose={() => setOpen(null)} />
      )}
      {open === 'second' && (
        <Dialog title="Zweiter" onClose={() => setOpen(null)}>
          .
        </Dialog>
      )}
    </>
  );
}

describe('Bestätigung, während des Sendens geschlossen', () => {
  async function closeWhileSending() {
    const actor = userEvent.setup();
    let resolve!: () => void;
    let reject!: (error: Error) => void;
    const pending = new Promise<void>((done, failed) => {
      resolve = done;
      reject = failed;
    });
    render(
      <ToastProvider>
        <TwoDialogs onConfirm={() => pending} />
      </ToastProvider>,
    );
    await actor.click(screen.getByRole('button', { name: 'Los' }));
    await actor.keyboard('{Escape}');
    await actor.click(screen.getByRole('button', { name: 'Zweiten öffnen' }));
    return { resolve, reject };
  }

  it('lässt bei Erfolg den inzwischen geöffneten Dialog offen', async () => {
    const { resolve } = await closeWhileSending();
    await act(async () => resolve());
    expect(screen.getByRole('dialog', { name: 'Zweiter' })).toBeInTheDocument();
  });

  it('meldet einen Fehler trotzdem', async () => {
    const { reject } = await closeWhileSending();
    await act(async () => reject(new RequestError(403, 'NUR_ADMIN', 'Das dürfen nur Admins.')));
    expect(screen.getByText('Das dürfen nur Admins.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Zweiter' })).toBeInTheDocument();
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
