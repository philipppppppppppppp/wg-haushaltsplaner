import type { HTMLAttributes } from 'react';

export function Card({
  tone,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { tone?: 'warn' | 'soft' }) {
  const classes = ['wg-card', tone && `wg-card--${tone}`, className].filter(Boolean).join(' ');
  return <section {...rest} className={classes} />;
}
