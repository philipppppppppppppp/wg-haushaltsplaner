import { IconButton } from './Button';
import { useToast } from './toastContext';

/** Einladungscode mit Kopieren und, wo das Gerät es kann, Teilen (je ein Tap). */
export function InviteCode({ code, large }: { code: string; large?: boolean }) {
  const showToast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      showToast({ message: 'Einladungscode kopiert.' });
    } catch {
      showToast({ message: `Kopieren ging nicht. Schreib den Code ab: ${code}` });
    }
  }

  async function share() {
    try {
      await navigator.share({ text: `Komm in unsere WG im WG-Planer. Einladungscode: ${code}` });
    } catch {
      // Die Person hat das Teilen abgebrochen.
    }
  }

  return (
    <div className={large ? 'wg-invite wg-invite--large' : 'wg-invite'}>
      <div className="wg-invite__text">
        <span className="wg-meta">Einladungscode</span>
        <b className="wg-invite__code">{code}</b>
      </div>
      <IconButton icon="copy" label="Code kopieren" onClick={() => void copy()} />
      {'share' in navigator && (
        <IconButton icon="share" label="Code teilen" onClick={() => void share()} />
      )}
    </div>
  );
}
