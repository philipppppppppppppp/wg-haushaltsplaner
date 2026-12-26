import type { ButtonHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icons';

export interface ButtonLook {
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger';
  small?: boolean;
  wide?: boolean;
}

/** Auch für Links, die wie Knöpfe aussehen. */
export function buttonClass({ variant = 'primary', small, wide }: ButtonLook = {}): string {
  return [
    'wg-btn',
    variant !== 'primary' && `wg-btn--${variant}`,
    small && 'wg-btn--small',
    wide && 'wg-btn--wide',
  ]
    .filter(Boolean)
    .join(' ');
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & ButtonLook & { busy?: boolean };

export function Button({ variant, small, wide, busy, className, type = 'button', ...rest }: Props) {
  const look = buttonClass({ variant, small, wide });
  return (
    <button
      {...rest}
      type={type}
      className={className ? `${look} ${className}` : look}
      disabled={busy || rest.disabled}
      aria-busy={busy || undefined}
    />
  );
}

/** Knopf nur mit Symbol; `label` nennt auch das Ziel („Bad putzen tauschen“). */
export function IconButton({
  icon,
  label,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & { icon: IconName; label: string }) {
  return (
    <button type="button" className="wg-icon-btn" {...rest} aria-label={label}>
      <Icon name={icon} />
    </button>
  );
}
