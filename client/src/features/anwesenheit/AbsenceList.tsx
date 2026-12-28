/* Laufende und künftige Abwesenheiten (AK-F7-1c, 1d). */
import type { Absence } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { IconButton } from '../../components/Button';
import { formatRange, relativeDay } from '../../lib/format';

interface Props {
  absences: Absence[];
  today: string;
  onRemove: (absence: Absence) => void;
}

/** „läuft gerade“ oder „beginnt in 3 Tagen“. */
function when({ from }: Absence, today: string): string {
  return from <= today ? 'läuft gerade' : `beginnt ${relativeDay(from, today)}`;
}

function Row({ absence, today, onRemove }: Omit<Props, 'absences'> & { absence: Absence }) {
  const { person, reason, from, to, canDelete } = absence;
  return (
    <li className="wg-item">
      <Avatar person={person} />
      <div className="wg-item__text">
        <span className="wg-item__title">{person.name}</span>
        <span className="wg-meta">
          {reason}, {formatRange(from, to, today)}
        </span>
        <span className="wg-meta">{when(absence, today)}</span>
      </div>
      {canDelete && (
        <div className="wg-item__actions">
          <IconButton
            icon="trash"
            label={`Abwesenheit von ${person.name} löschen (${reason}, ${formatRange(from, to, today)})`}
            onClick={() => onRemove(absence)}
          />
        </div>
      )}
    </li>
  );
}

export function AbsenceList({ absences, ...rest }: Props) {
  return (
    <ul className="wg-list">
      {absences.map((absence) => (
        <Row key={absence.id} absence={absence} {...rest} />
      ))}
    </ul>
  );
}
