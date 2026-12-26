import type { ReactNode } from 'react';

export function Chip({
  tone,
  children,
}: {
  tone?: 'primary' | 'accent' | 'ok' | 'warn';
  children: ReactNode;
}) {
  return <span className={tone ? `wg-chip wg-chip--${tone}` : 'wg-chip'}>{children}</span>;
}
