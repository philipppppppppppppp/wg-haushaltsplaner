import type { ReactNode } from 'react';
import { Link } from 'react-router';

interface Props {
  title: string;
  text?: ReactNode;
  /** Am Handy zurück zu „Mehr“ (Anwesenheit, Duelle, Tausch, Datenschutz). */
  backToMore?: boolean;
  actions?: ReactNode;
}

export function PageHeader({ title, text, backToMore, actions }: Props) {
  return (
    <div className="wg-page-head">
      <div className="wg-page-head__text">
        {backToMore && (
          <Link className="wg-back wg-only-phone" to="/mehr">
            ‹ Mehr
          </Link>
        )}
        <h1>{title}</h1>
        {text && <p className="wg-muted">{text}</p>}
      </div>
      {actions}
    </div>
  );
}
