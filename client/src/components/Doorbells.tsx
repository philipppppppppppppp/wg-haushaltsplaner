/* Das Klingelbrett: je Zeile ein Schild mit Klingelknopf (Mein Plan und Anmelden). */
import type { CSSProperties } from 'react';
import type { Member } from '../api/types';
import { memberClass } from './Avatar';

/** Zierde neben der Überschrift: wer in der WG wohnt und wer gerade weg ist. */
export function MemberBoard({ members }: { members: readonly Member[] }) {
  return (
    <div className="wg-board wg-hero__board" aria-hidden="true">
      {members.map((member) => (
        <div
          key={member.id}
          className={`wg-board__row ${memberClass(member)}${member.away ? ' is-away' : ''}`}
        >
          <span className="wg-board__name">{member.name}</span>
          {member.away && <span className="wg-board__note">weg</span>}
          <span className="wg-bell" />
        </div>
      ))}
    </div>
  );
}

/** Großes Brett mit Text; `--wg-step` versetzt das Aufleuchten beim Laden. */
export function TextBoard({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <ul className="wg-board wg-board--large">
      {rows.map(([name, note], index) => (
        <li key={name} className="wg-board__row" style={{ '--wg-step': index } as CSSProperties}>
          <span className="wg-board__name">{name}</span>
          <span className="wg-board__note">{note}</span>
          <span className="wg-bell" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
