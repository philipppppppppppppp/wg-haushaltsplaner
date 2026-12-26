import { House } from '../../components/House';
import { Icon, type IconName } from '../../components/Icons';
import { ThemeButton } from '../../components/ThemeButton';
import { useSession } from '../../lib/session';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { AuthForm } from './AuthForm';
import { SocialButtons } from './SocialButtons';

const FEATURES: [IconName, string][] = [
  ['repeat', 'Ein Plan, der sich selbst weiterdreht'],
  ['duel', 'Aufgaben tauschen oder darum spielen'],
  ['kosten', 'Wer schuldet wem, auf einen Blick'],
];

function Brand() {
  return (
    <section className="wg-brand">
      <div className="wg-brand__inner">
        <span className="wg-logo wg-logo--large">
          <Icon name="wg" />
        </span>
        <h1>WG-Planer</h1>
        <p>Putzplan, Kosten, Einkauf und wer gerade weg ist. Für WGs mit 3 bis 6 Leuten.</p>
        <House className="wg-brand__art" />
        <ul className="wg-features">
          {FEATURES.map(([icon, text]) => (
            <li key={icon}>
              <Icon name={icon} />
              <span>{text}</span>
            </li>
          ))}
        </ul>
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
