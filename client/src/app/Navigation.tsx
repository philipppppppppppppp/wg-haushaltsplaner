import { NavLink, useLocation } from 'react-router';
import { Icon } from '../components/Icons';
import { useRequestCounts, type RequestCounts } from '../lib/counts';
import { preloadArea, type Area } from './areas';

function linkClass(area: Area, current: Area | undefined): string {
  const classes = ['wg-nav__link'];
  if (area.placement === 'extra') classes.push('wg-nav__link--extra');
  // Am Handy steht „Mehr“ für die Bereiche, die nur darüber erreichbar sind.
  if (area.id === 'mehr' && current && current.placement !== 'main') classes.push('is-parent');
  return classes.join(' ');
}

/** Zähler offener Anfragen; vorgelesen „2 offene Anfragen“. */
function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="wg-badge">
      {count}
      <span className="wg-sr-only">{count === 1 ? ' offene Anfrage' : ' offene Anfragen'}</span>
    </span>
  );
}

function AreaLink({ area, className, counts }: { area: Area; className: string; counts: RequestCounts }) {
  return (
    <NavLink
      className={className}
      to={area.path}
      end={area.path === '/'}
      onPointerEnter={() => preloadArea(area)}
      onPointerDown={() => preloadArea(area)}
      onFocus={() => preloadArea(area)}
    >
      <span className="wg-nav__icon">
        <Icon name={area.icon} />
      </span>
      <span className="wg-nav__label">{area.label}</span>
      <Badge count={area.badge?.(counts) ?? 0} />
    </NavLink>
  );
}

export function Navigation({ areas }: { areas: readonly Area[] }) {
  const counts = useRequestCounts();
  const { pathname } = useLocation();
  const current = areas.find((area) => area.path === pathname);
  return (
    <nav className="wg-nav" aria-label="Hauptnavigation">
      <div className="wg-nav__brand">
        <img className="wg-logo" src="/icon.svg" alt="" width="32" height="32" />
        <b className="wg-wordmark">WG-Planer</b>
      </div>
      <div className="wg-nav__list">
        {areas
          .filter((area) => area.placement !== 'sub')
          .map((area) => (
            <AreaLink key={area.id} area={area} counts={counts} className={linkClass(area, current)} />
          ))}
      </div>
    </nav>
  );
}
