import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { Field, FormAlert } from '../../components/Field';
import { useSession } from '../../lib/session';
import { useSubmit } from '../../lib/useSubmit';
import { validateLogin, validateRegister } from './validate';

type Values = { name: string; email: string; password: string };

export function AuthForm({ register }: { register: boolean }) {
  const session = useSession();
  const { formRef, onSubmit, busy, fieldErrors, formError } = useSubmit<Values>({
    validate: register ? validateRegister : validateLogin,
    fieldFor: { EMAIL_VERGEBEN: 'email' },
    send: ({ name, email, password }) =>
      register
        ? session.register({ name: name.trim(), email: email.trim(), password })
        : session.login({ email: email.trim(), password }),
  });
  return (
    <>
      <form className="wg-form" noValidate ref={formRef} onSubmit={onSubmit}>
        {register && (
          <Field label="Name" name="name" autoComplete="given-name" maxLength={30} error={fieldErrors.name} />
        )}
        <Field
          label="E-Mail"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="name@beispiel.de"
          maxLength={254}
          error={fieldErrors.email}
        />
        <Field
          label="Passwort"
          name="password"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          hint={register ? 'Mindestens 8 Zeichen.' : undefined}
          maxLength={128}
          error={fieldErrors.password}
        />
        <FormAlert message={formError} />
        <Button type="submit" wide busy={busy}>
          {register ? 'Konto anlegen' : 'Anmelden'}
        </Button>
      </form>
      <Link className="wg-link" to={register ? '/anmelden' : '/registrieren'}>
        {register ? 'Ich habe schon ein Konto' : 'Neu hier? Konto anlegen'}
      </Link>
    </>
  );
}
