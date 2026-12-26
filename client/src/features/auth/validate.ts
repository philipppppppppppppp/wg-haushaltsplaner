import type { FieldErrors } from '../../lib/useSubmit';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function emailError(email: string): FieldErrors {
  return EMAIL.test(email.trim())
    ? {}
    : { email: 'Bitte gib eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.de.' };
}

export function validateLogin(values: { email: string; password: string }): FieldErrors {
  return {
    ...emailError(values.email),
    ...(values.password ? {} : { password: 'Bitte gib dein Passwort ein.' }),
  };
}

export function validateRegister(values: {
  name: string;
  email: string;
  password: string;
}): FieldErrors {
  return {
    ...(values.name.trim() ? {} : { name: 'Bitte gib deinen Namen ein.' }),
    ...emailError(values.email),
    ...(values.password.length >= 8
      ? {}
      : { password: 'Das Passwort braucht mindestens 8 Zeichen.' }),
  };
}
