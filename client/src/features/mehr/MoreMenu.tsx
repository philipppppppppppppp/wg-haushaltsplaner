/*
 * Wege, die nicht in der Navigation stehen. Am Handy fehlen dort Anwesenheit, Duelle und Tausch,
 * zum Datenschutz führt überall nur diese Zeile.
 */
import { Link } from 'react-router';
import { Icon, type IconName } from '../../components/Icons';
import { useRequestCounts } from '../../lib/counts';

interface RowProps {
  to: string;
  icon: IconName;
  label: string;
  text: string;
  count?: number;
  phoneOnly?: boolean;
}

/**
 * Ganze Zeile als Link. Sichtbarer Text und Name sind derselbe
 * (axe: label-content-name-mismatch).
 */
function Row({ to, icon, label, text, count = 0, phoneOnly }: RowProps) {
  return (
    <li className={phoneOnly ? 'wg-only-phone' : undefined}>
      <Link className="wg-item wg-rowbtn" to={to}>
        <Icon name={icon} />
        <span className="wg-item__text">
          <b>
            {label}
            {count > 0 && (
              <>
                {' '}
                <span className="wg-chip wg-chip--accent">({count} für dich)</span>
              </>
            )}
          </b>
          <span className="wg-meta">{text}</span>
        </span>
      </Link>
    </li>
  );
}

export function MoreMenu() {
  const { incomingSwaps, incomingDuels } = useRequestCounts();
  return (
    <ul className="wg-list wg-menu">
      <Row
        to="/anwesenheit"
        icon="calendar"
        label="Zur Anwesenheit"
        text="Wer ist wann nicht da?"
        phoneOnly
      />
      <Row
        to="/duelle"
        icon="duel"
        label="Zu den Duellen"
        text="Spiele um Aufgaben"
        count={incomingDuels}
        phoneOnly
      />
      <Row
        to="/tausch"
        icon="swap"
        label="Zum Tausch"
        text="Aufgaben untereinander tauschen"
        count={incomingSwaps}
        phoneOnly
      />
      <Row to="/datenschutz" icon="lock" label="Datenschutz" text="Deine Daten und dein Konto" />
    </ul>
  );
}
