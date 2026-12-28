import { TextBoard } from '../../components/Doorbells';
import { ThemeButton } from '../../components/ThemeButton';
import { useSession } from '../../lib/session';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { AuthForm } from './AuthForm';
import { SocialButtons } from './SocialButtons';

const FEATURES = [
  ['Putzplan', 'dreht sich von selbst weiter'],
  ['Kosten', 'auf den Cent geteilt'],
  ['Einkauf', 'eine Liste für alle'],
  ['Tausch und Duell', 'wenn du nicht dran sein willst'],
] as const;

function Brand() {
  return (
    <section className="wg-brand">
      <div className="wg-brand__inner">
        <h1>WG-Planer</h1>
        <p>Putzplan, Kosten, Einkauf und wer gerade weg ist. Für WGs mit 3 bis 6 Leuten.</p>
        <TextBoard rows={FEATURES} />
      </div>
    </section>
  );
}

/** Willkommen, Anmelden und Registrieren. */
export default function AuthPage({ register = false }: { register?: boolean }) {
  const { state } = useSession();
  const notice = state.status === 'anonymous' ? state.notice : null;
  useDocumentTitle(register ? 'Konto anlegen' : 'Anmelden');
  return (
    <div className="wg-auth">
      <Brand />
      <main className="wg-auth__panel">
        <div className="wg-auth__box">
          <div className="wg-row wg-row--between">
            <h2>{register ? 'Konto anlegen' : 'Willkommen zurück'}</h2>
            <ThemeButton />
          </div>
          {notice && (
            <p className="wg-note" role="status">
              {notice}
            </p>
          )}
          <SocialButtons />
          {/* key: beim Wechsel zwischen Anmelden und Registrieren alte Fehler verwerfen */}
          <AuthForm key={String(register)} register={register} />
        </div>
      </main>
    </div>
  );
}
