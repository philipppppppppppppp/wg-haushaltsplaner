/* 3-Wochen-Übersicht ab heute (AK-F7-1d). Nur der Kasten scrollt seitlich. */
import type { Absence, Member } from '../../api/types';
import { Avatar } from '../../components/Avatar';
import { addDays, monthName, weekday } from '../../lib/format';

const DAYS = 21;
const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

const dayNumber = (day: string) => Number(day.slice(8));
const longDay = (day: string) => `${dayNumber(day)}. ${monthName(day.slice(0, 7))}`;

function HeadCell({ day, today }: { day: string; today: string }) {
  const kind = [day === today && 'is-today', weekday(day) % 6 === 0 && 'is-weekend']
    .filter(Boolean)
    .join(' ');
  return (
    <th scope="col" className={kind || undefined}>
      <span aria-hidden="true">{WEEKDAYS[weekday(day)]}</span>
      <b aria-hidden="true">{dayNumber(day)}</b>
      <span className="wg-sr-only">
        {WEEKDAYS[weekday(day)]}, {longDay(day)}
      </span>
    </th>
  );
}

function DayCell({ day, today, absences }: { day: string; today: string; absences: Absence[] }) {
  const reasons = absences.filter((a) => a.from <= day && day <= a.to).map((a) => a.reason);
  const away = reasons.length > 0;
  const classes = ['wg-day', away && 'wg-day--away', day === today && 'is-today']
    .filter(Boolean)
    .join(' ');
  return (
    <td className={classes} title={away ? reasons.join(', ') : undefined}>
      <span className="wg-sr-only">{away ? `weg: ${reasons.join(', ')}` : 'da'}</span>
    </td>
  );
}

interface Props {
  today: string;
  members: Member[];
  absences: Absence[];
}

export function Timeline({ today, members, absences }: Props) {
  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, index));
  return (
    <section aria-labelledby="timeline-title">
      <div className="wg-section-head">
        <h2 id="timeline-title">Die nächsten 3 Wochen</h2>
        <span className="wg-meta">
          {longDay(today)} bis {longDay(days[DAYS - 1]!)}
        </span>
      </div>
      {/* Seitlich Scrollbares muss auch mit der Tastatur erreichbar sein. */}
      {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex */}
      <div className="wg-scroll" tabIndex={0} role="region" aria-label="Anwesenheit der nächsten 3 Wochen">
        <table className="wg-timeline">
          <thead>
            <tr>
              <th scope="col">
                <span className="wg-sr-only">Person</span>
              </th>
              {days.map((day) => (
                <HeadCell key={day} day={day} today={today} />
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const own = absences.filter((a) => a.person.id === member.id);
              return (
                <tr key={member.id}>
                  <th scope="row">
                    <Avatar person={member} size="small" />
                    <span className="wg-timeline__name">{member.name}</span>
                  </th>
                  {days.map((day) => (
                    <DayCell key={day} day={day} today={today} absences={own} />
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="wg-legend" aria-hidden="true">
        <span>
          <span className="wg-swatch" />
          da
        </span>
        <span>
          <span className="wg-swatch wg-swatch--away" />
          weg (gestreift)
        </span>
      </div>
    </section>
  );
}
